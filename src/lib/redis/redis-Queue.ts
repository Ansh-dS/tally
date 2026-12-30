// takes data from redis and store it inside database.
// if having same formId and two different insertions then the below will store the latest one.

// Just adding job to queue.
import { Queue } from 'bullmq'
import { redisOptions } from '@redis/redis-connection'
import { Prisma } from '@prisma/client'
import { FormHeader } from '@utils/store'
import type { VisitorProgress } from './visitor'

// BullMQ queues used to decouple fast Redis writes from slower PostgreSQL sync jobs.
export interface FormJob {
  jobId: string
  userId: string
  formData?: {
    blocks: Prisma.InputJsonValue
    header: FormHeader
  }
}

export interface VisitorJob {
  jobId: string
  visitorData?: VisitorProgress
}

export const formQueue = new Queue<FormJob>('formQueue', {
  connection: redisOptions,
  defaultJobOptions: { removeOnComplete: true, removeOnFail: true },
})

export const visitorQueue = new Queue<VisitorJob>('visitorQueue', {
  connection: redisOptions,
  defaultJobOptions: { removeOnComplete: true, removeOnFail: true },
})

export interface AiDropOffJob {
  userId?: string
}

export const aiDropOffsQueue = new Queue<AiDropOffJob>('ai-dropoffs-queue', {
  connection: redisOptions,
  defaultJobOptions: { removeOnComplete: true, removeOnFail: true },
})

// Register the repeatable cron job for nightly drop-off dispatch
// sec, miniute, hour, everyday, month, hour=> {a, b, c, d, e, f}
/*
aiDropOffsQueue.add(
  'dispatch-daily-dropoff-users',
  {},
  {
    repeat: { pattern: '0 0 0 * * *' },
  }
)
*/
