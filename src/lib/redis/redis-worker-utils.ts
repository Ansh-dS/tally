import { handleQueryError } from '@db/query-error'
import { FormHeader } from '@utils/store'
import { Prisma } from '@prisma/client'
import { prismaClient } from '@db/client'
import redisClient from '@redis/redis-connection'
import { VisitorProgress } from './visitor'

interface formType {
  /* 
       Generic TS interfaces (like FormBlock[]) often clash with Prisma's strict internal JSON types:
        so we use "InputJsonValue"
    */
  blocks: Prisma.InputJsonValue
  header?: FormHeader
  title?: string
  description?: string
}

export async function syncFormToDatabase(formId: string, payload?: formType) {
  // formId is guaranteed to be a real database ID now (e.g. cuid123)
  let form = payload

  if (!form) {
    const redisData = await redisClient.get(`draft:form:${formId}`)
    if (!redisData) {
      console.warn(`WORKER: no draft found in Redis for form ${formId}`)
      return
    }
    form = JSON.parse(redisData) as formType
  }

  try {
    // We just do a simple update!
    await prismaClient.form.update({
      where: { id: formId },
      data: {
        blocks:
          typeof form.blocks === 'string'
            ? form.blocks
            : JSON.stringify(form.blocks),
        title: form.title ?? form.header?.title,
        description: form.description ?? form.header?.description,
      },
    })
    console.log('Data stored successfully in database. ')
  } catch (err) {
    const handled = handleQueryError(err, 'src/lib/redis/redis-worker')
    if (handled.message === 'Record not found or access denied.') {
      console.warn(
        `WORKER: Form ${formId} not found in database (likely a demo form or recently deleted). Skipping sync.`
      )
      return
    }
    throw new Error(handled.message || 'WORKER: failed to update form')
  }
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

function parseQuestionNumber(questionKey: string): number | null {
  const match = /^q(\d+)$/.exec(questionKey)
  if (!match) return null
  return Number(match[1])
}

function parseCachedVisitorProgress(
  cachedVisitorJson: string,
  visitorId: string
): VisitorProgress | null {
  let rawParsed: unknown
  try {
    rawParsed = JSON.parse(cachedVisitorJson)
  } catch (err) {
    console.warn(
      `WORKER: malformed visitor cache for ${visitorId}; skipping sync.`,
      err
    )
    return null
  }

  if (
    rawParsed === null ||
    typeof rawParsed !== 'object' ||
    Array.isArray(rawParsed)
  ) {
    console.warn(
      `WORKER: invalid visitor cache shape for ${visitorId}; skipping sync.`
    )
    return null
  }

  const candidate = rawParsed as Record<string, unknown>
  if (
    !isNonEmptyString(candidate.formId) ||
    !isNonEmptyString(candidate.visitorId) ||
    !isNonEmptyString(candidate.userAgent) ||
    !isNonEmptyString(candidate.lastQuestionVisited)
  ) {
    console.warn(
      `WORKER: incomplete visitor cache for ${visitorId}; skipping sync.`
    )
    return null
  }

  return {
    formId: candidate.formId,
    visitorId: candidate.visitorId,
    userAgent: candidate.userAgent,
    lastQuestionVisited: candidate.lastQuestionVisited,
  }
}

function pickFurthestQuestion(
  existingQuestion: string | undefined,
  incomingQuestion: string
): string {
  if (!existingQuestion) return incomingQuestion

  const existingNumber = parseQuestionNumber(existingQuestion)
  const incomingNumber = parseQuestionNumber(incomingQuestion)
  if (
    existingNumber !== null &&
    incomingNumber !== null &&
    incomingNumber < existingNumber
  ) {
    return existingQuestion
  }

  return incomingQuestion
}

export async function saveVisitorProgressFromRedisToDb(visitorId: string) {
  // 1. Validate the incoming visitorId from the queue job.
  if (!isNonEmptyString(visitorId)) {
    throw new Error('WORKER: missing visitorId')
  }

  // 2. Read the latest snapshot from Redis; skip cleanly if missing (e.g. already submitted).
  const cachedVisitorJson = await redisClient.get(`store:visitor:${visitorId}`)
  if (!cachedVisitorJson) {
    console.warn(
      `WORKER: no cached progress found in Redis for visitor ${visitorId}`
    )
    return
  }

  // 3. Parse and validate the cached snapshot before touching the database.
  const visitorProgressFromRedis = parseCachedVisitorProgress(
    cachedVisitorJson,
    visitorId
  )
  if (!visitorProgressFromRedis) {
    return
  }

  // 4. Upsert the visitor row without moving lastVisitedQuestion backwards on out-of-order jobs.
  try {
    const visitorRowFromDb = await prismaClient.formVisitor.findUnique({
      where: {
        formId_visitorId: {
          formId: visitorProgressFromRedis.formId,
          visitorId: visitorProgressFromRedis.visitorId,
        },
      },
      select: { lastVisitedQuestion: true },
    })

    const furthestQuestionKey = pickFurthestQuestion(
      visitorRowFromDb?.lastVisitedQuestion,
      visitorProgressFromRedis.lastQuestionVisited
    )

    await prismaClient.formVisitor.upsert({
      where: {
        formId_visitorId: {
          formId: visitorProgressFromRedis.formId,
          visitorId: visitorProgressFromRedis.visitorId,
        },
      },
      update: {
        userAgent: visitorProgressFromRedis.userAgent,
        lastVisitedQuestion: furthestQuestionKey,
      },
      create: {
        formId: visitorProgressFromRedis.formId,
        visitorId: visitorProgressFromRedis.visitorId,
        userAgent: visitorProgressFromRedis.userAgent,
        lastVisitedQuestion: furthestQuestionKey,
      },
    })
  } catch (err) {
    // 5. Skip cleanly if the parent form was deleted; rethrow all other database errors.
    const queryError = handleQueryError(err, 'src/lib/redis/redis-worker-utils')
    const errorMessage = queryError.message ?? ''
    const isMissingFormError =
      errorMessage === 'Record not found or access denied.' ||
      errorMessage.toLowerCase().includes('foreign key')

    if (isMissingFormError) {
      console.warn(
        `WORKER: Form ${visitorProgressFromRedis.formId} not found while syncing visitor ${visitorProgressFromRedis.visitorId}. Skipping sync.`
      )
      return
    }

    throw new Error(errorMessage || 'WORKER: failed to sync visitor progress')
  }
}
