import { prismaClient } from '@db/client'
import { Prisma } from '@prisma/client'
import redisClient from '@redis/redis-connection'
import { getUserDropOffCountsLast24h } from './ai-dropoff-data'
import { aiResponse } from '../ai/chooseAi/llmProvider'
import { type DashboardDropoffInsight } from '../ai/inputsAndOutputs'
import { aiDropOffsQueue } from './redis-Queue'

const DROP_OFF_BATCH_SIZE = 500
const DAILY_DISPATCH_LOCK_TTL_SECONDS = 3600
const VALID_SEVERITY_LEVELS = new Set(['Low', 'Medium', 'High', 'Critical'])

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

function isSeverityLevel(
  value: unknown
): value is DashboardDropoffInsight['severityLevel'] {
  return typeof value === 'string' && VALID_SEVERITY_LEVELS.has(value)
}

function parseLLMResponseForDropoffInsights(
  raw: unknown
): DashboardDropoffInsight | null {
  // 1. Reject non-object or array payloads from the LLM.
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return null
  }

  const {
    severityLevel,
    executiveSummary,
    suspectedFrictionPoints,
    actionableRecommendations,
  } = raw as Record<string, unknown>

  // 2. Validate severity level and executive summary fields.
  if (!isSeverityLevel(severityLevel) || typeof executiveSummary !== 'string') {
    return null
  }

  // 3. Validate list fields before returning the typed insight.
  if (
    !isStringArray(suspectedFrictionPoints) ||
    !isStringArray(actionableRecommendations)
  ) {
    return null
  }

  return {
    severityLevel,
    executiveSummary,
    suspectedFrictionPoints,
    actionableRecommendations,
  }
}

async function fetchUsersWithRecentDropOffsBatch(
  oneDayAgo: Date,
  lastSeenUserId: string | null
): Promise<{ id: string }[]> {
  return prismaClient.user.findMany({
    where: {
      forms: {
        some: {
          formVisitors: {
            some: {
              hasSubmitted: false,
              createdAt: { gte: oneDayAgo },
            },
          },
        },
      },
    },
    select: { id: true },
    orderBy: { id: 'asc' },
    take: DROP_OFF_BATCH_SIZE,
    ...(lastSeenUserId ? { cursor: { id: lastSeenUserId }, skip: 1 } : {}),
  })
}

async function enqueueDropOffJobsForBatch(
  userIds: string[],
  runDate: string
): Promise<void> {
  await aiDropOffsQueue.addBulk(
    userIds.map((userId) => ({
      name: 'summarize-user-dropoffs',
      data: { userId },
      opts: { jobId: `dropoff-${userId}-${runDate}` },
    }))
  )
}

// Finds users who had form abandonment in the last 24h and enqueues them in batches.
export const enqueueNightlyDropOffJobs = async () => {
  const runDate = new Date().toISOString().slice(0, 10)
  const lockKey = `lock:ai-dropoffs:${runDate}`

  // 1. Acquire a daily Redis lock so only one replica dispatches jobs for this date.
  const lockAcquired = await redisClient.set(
    lockKey,
    '1',
    'EX',
    DAILY_DISPATCH_LOCK_TTL_SECONDS,
    'NX'
  )

  if (lockAcquired !== 'OK') {
    console.log(
      `Skipping daily drop-off dispatch; lock already held for ${runDate}.`
    )
    return
  }

  try {
    // 2. Walk users with recent unsubmitted visitors in cursor-paginated batches.
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000)
    let lastSeenUserId: string | null = null
    let totalDispatchedUsers = 0

    while (true) {
      const userBatch = await fetchUsersWithRecentDropOffsBatch(
        oneDayAgo,
        lastSeenUserId
      )

      if (userBatch.length === 0) {
        break
      }

      const userIds = userBatch.map((user) => user.id)
      await enqueueDropOffJobsForBatch(userIds, runDate)

      totalDispatchedUsers += userBatch.length
      lastSeenUserId = userBatch[userBatch.length - 1].id

      if (userBatch.length < DROP_OFF_BATCH_SIZE) {
        break
      }
    }

    // 3. Log the final dispatch summary for this run.
    if (totalDispatchedUsers === 0) {
      console.log(
        'Midnight Job Complete: No active drop-off analytics found today.'
      )
      return
    }

    console.log(
      `Dispatched ${totalDispatchedUsers} users to the nightly drop-off AI queue.`
    )
  } catch (err) {
    await redisClient.del(lockKey)
    console.error('Failed to dispatch nightly drop-off AI jobs:', err)
    throw err
  }
}

// Builds drop-off stats for one user, calls the AI service, and saves the UserInsight row.
export const generateAndSaveDropOffInsight = async (userId: string) => {
  try {
    // 1. Aggregate today's drop-off stats for this user's workspace.
    const dropOffStats = await getUserDropOffCountsLast24h(userId)

    if (
      dropOffStats.status !== 'success' ||
      dropOffStats.totalWorkspaceDropOffs === 0
    ) {
      console.log(
        `Skipping insight storage for user ${userId}; no drop-off data was available.`
      )
      return
    }

    // 2. Call the LLM provider to generate drop-off insights.
    const llmResponse = await aiResponse({
      modelName: 'Groq',
      featureType: "DASHBOARD_DROPOFF'S",
      data: dropOffStats,
    })

    if (!llmResponse || llmResponse.status !== 'success' || !llmResponse.data) {
      console.error(
        `AI drop-off analysis failed for user ${userId}:`,
        llmResponse?.message ?? 'Empty LLM response'
      )
      return
    }

    // 3. Validate the LLM JSON shape before saving to Postgres.
    const validatedInsight = parseLLMResponseForDropoffInsights(llmResponse.data)

    if (!validatedInsight) {
      console.error(
        `LLM returned a malformed drop-off insight for user ${userId}.`
      )
      return
    }

    // 4. Save the validated insight and log success only after the write completes.
    await prismaClient.userInsight.create({
      data: {
        userId,
        aiInsight: validatedInsight as unknown as Prisma.InputJsonValue,
      },
    })

    console.log(`Saved nightly AI drop-off insight for user: ${userId}`)
  } catch (err) {
    console.error(`Failed to process nightly drop-off insight for user ${userId}:`, err)
    throw err
  }
}
