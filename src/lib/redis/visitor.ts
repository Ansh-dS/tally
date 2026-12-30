'use server'
import redisClient from '@redis/redis-connection'
import { headers } from 'next/headers'
import { generateVisitorCookie, getVisitor } from '@auth/cookies'
import { generateVisitorToken } from '@auth/jwt'
import { visitorQueue } from './redis-Queue'

export interface VisitorTokenInput {
  visitorId: string
  userAgent: string
  formId: string
}

export interface VisitorProgress {
  lastQuestionVisited: string
  visitorId: string
  userAgent: string
  formId: string
}

const QUEUE_DELAY_MS = 2000
const VISITOR_TTL_SECONDS = 86400

export async function createVisitor(formId: string): Promise<VisitorProgress> {
  const visitorDetails = await getVisitor()

  // Generate a new visitor token cookie if this browser does not have one yet.
  if (visitorDetails === null) {
    const requestHeaders = await headers()
    const userAgent = requestHeaders.get('user-agent') || 'Unknown Browser'

    const visitorToken = generateVisitorToken(userAgent, formId)
    await generateVisitorCookie(visitorToken)
    return {
      userAgent,
      visitorId: visitorToken,
      formId,
      lastQuestionVisited: 'q1',
    }
  }

  return { ...visitorDetails, lastQuestionVisited: 'q1' }
}

// Store latest visitor progress in Redis and enqueue a deduplicated sync job.
export async function cacheVisitorAndEnqueueJob(
  details: VisitorTokenInput,
  lastQuestionVisited: string
): Promise<{ status: 'success' | 'error'; message: string }> {
  const visitorProgress: VisitorProgress = {
    ...details,
    lastQuestionVisited,
  }

  const stringifiedData = JSON.stringify(visitorProgress)
  try {
    // 1. Save the latest progress snapshot in Redis so the worker reads fresh state.
    const redisResponse = await redisClient.set(
      `store:visitor:${visitorProgress.visitorId}`,
      stringifiedData,
      'EX',
      VISITOR_TTL_SECONDS
    )

    if (redisResponse !== 'OK') {
      return {
        status: 'error',
        message: 'Failed to cache visitor progress in Redis.',
      }
    }

    // 2. Enqueue a delayed job keyed by visitorId so rapid updates coalesce into one DB write.
    await visitorQueue.add(
      'sync-visitor-details',
      {
        jobId: visitorProgress.visitorId,
        visitorData: visitorProgress,
      },
      {
        jobId: visitorProgress.visitorId,
        removeOnComplete: true,
        delay: QUEUE_DELAY_MS,
      }
    )

    return { status: 'success', message: '' }
  } catch (err) {
    console.error("Can't store visitorDetails in redis ", err)
    return {
      status: 'error',
      message:
        err instanceof Error
          ? err.message
          : 'Failed to store visitor progress in Redis.',
    }
  }
}
