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

function parseQuestionNumber(questionKey: string): number | null {
  const match = /^q(\d+)$/.exec(questionKey)
  if (!match) return null
  return Number(match[1])
}

export async function syncVisitorProgress(data: VisitorProgress | undefined) {
  if (!data) {
    throw new Error('WORKER: missing visitor progress')
  }

  // 1. Prefer the latest progress snapshot stored in Redis over the delayed job payload.
  let latestProgress = data
  const cachedVisitorJson = await redisClient.get(
    `store:visitor:${data.visitorId}`
  )
  if (cachedVisitorJson) {
    try {
      const parsed = JSON.parse(cachedVisitorJson) as VisitorProgress
      if (parsed.formId && parsed.visitorId && parsed.lastQuestionVisited) {
        latestProgress = parsed
      }
    } catch {
      console.warn(
        `WORKER: malformed visitor cache for ${data.visitorId}; falling back to job payload.`
      )
    }
  }

  // 2. Upsert the visitor row without moving lastVisitedQuestion backwards on out-of-order jobs.
  try {
    const existingVisitor = await prismaClient.formVisitor.findUnique({
      where: {
        formId_visitorId: {
          formId: latestProgress.formId,
          visitorId: latestProgress.visitorId,
        },
      },
      select: { lastVisitedQuestion: true },
    })

    let nextQuestion = latestProgress.lastQuestionVisited
    if (existingVisitor) {
      const existingNumber = parseQuestionNumber(
        existingVisitor.lastVisitedQuestion
      )
      const incomingNumber = parseQuestionNumber(
        latestProgress.lastQuestionVisited
      )
      if (
        existingNumber !== null &&
        incomingNumber !== null &&
        incomingNumber < existingNumber
      ) {
        nextQuestion = existingVisitor.lastVisitedQuestion
      }
    }

    await prismaClient.formVisitor.upsert({
      where: {
        formId_visitorId: {
          formId: latestProgress.formId,
          visitorId: latestProgress.visitorId,
        },
      },
      update: {
        userAgent: latestProgress.userAgent,
        lastVisitedQuestion: nextQuestion,
      },
      create: {
        formId: latestProgress.formId,
        visitorId: latestProgress.visitorId,
        userAgent: latestProgress.userAgent,
        lastVisitedQuestion: nextQuestion,
      },
    })
  } catch (err) {
    const handled = handleQueryError(err, 'src/lib/redis/redis-worker-utils')
    if (
      handled.message === 'Record not found or access denied.' ||
      (handled.message ?? '').toLowerCase().includes('foreign key')
    ) {
      console.warn(
        `WORKER: Form ${latestProgress.formId} not found while syncing visitor ${latestProgress.visitorId}. Skipping sync.`
      )
      return
    }
    throw new Error(
      handled.message || 'WORKER: failed to sync visitor progress'
    )
  }
}
