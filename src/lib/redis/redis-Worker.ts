// This is independent file which we have to start using another terminal and command.
import { Worker, Job } from 'bullmq'
import { redisOptions } from '@redis/redis-connection'
import { FormJob, VisitorJob } from './redis-Queue'
import { syncFormToDatabase, syncVisitorProgress } from './redis-worker-utils'
import {
  enqueueNightlyDropOffJobs,
  generateAndSaveDropOffInsight,
} from './aiDropOffs'

// 1. formWorker.
const formWorker = new Worker<FormJob>(
  'formQueue',
  async (job: Job<FormJob>) => {
    const { jobId } = job.data // asking data from queue.
    await syncFormToDatabase(jobId)
  },
  {
    connection: redisOptions, // provding redis credentials.
    autorun: false /* autorun: false prevents the worker from starting the moment this file is imported.*/,
  }
)

// worker event loging.
formWorker.on('completed', (job) => console.log('job completed', job.id))
formWorker.on('failed', (job, err) =>
  console.error(new Date().toISOString(), 'WORKER FAILED:', job?.id, err)
)
formWorker.on('error', (err) =>
  console.error(new Date().toISOString(), 'WORKER ERROR:', err)
)

// 2. visitorWorker
const visitorWorker = new Worker<VisitorJob>(
  'visitorQueue',
  async (job: Job<VisitorJob>) => {
    const { visitorData } = job.data // asking data from queue.
    await syncVisitorProgress(visitorData)
  },
  {
    connection: redisOptions,
    autorun: false,
  }
)

visitorWorker.on('completed', (job) =>
  console.log('visitor job completed', job.id)
)
visitorWorker.on('failed', (job, err) =>
  console.error(
    new Date().toISOString(),
    'VISITOR WORKER FAILED:',
    job?.id,
    err
  )
)
visitorWorker.on('error', (err) =>
  console.error(new Date().toISOString(), 'VISITOR WORKER ERROR:', err)
)

// 3. aiDropOffsWorker
const aiDropOffsWorker = new Worker(
  'ai-dropoffs-queue',
  async (job: Job) => {
    if (job.name === 'dispatch-daily-dropoff-users') {
      await enqueueNightlyDropOffJobs()
    } else if (job.name === 'summarize-user-dropoffs') {
      const { userId } = job.data
      if (userId) {
        await generateAndSaveDropOffInsight(userId)
      }
    }
  },
  {
    connection: redisOptions,
    autorun: false,
    concurrency: 5,
    limiter: {
      max: 20,
      duration: 60_000,
    },
  }
)

aiDropOffsWorker.on('completed', (job) =>
  console.log('AI DropOffs job completed', job.name, job.id)
)
aiDropOffsWorker.on('failed', (job, err) =>
  console.error(
    new Date().toISOString(),
    'AI DROPOFFS WORKER FAILED:',
    job?.id,
    err
  )
)
aiDropOffsWorker.on('error', (err) =>
  console.error(new Date().toISOString(), 'AI DROPOFFS WORKER ERROR:', err)
)

/* 4. Entry point — called immediately because this file runs as a standalone worker process. */
export function startWorker() {
  formWorker.run().catch((err) => {
    console.error('FORM WORKER: failed to start', err)
  })
  visitorWorker.run().catch((err) => {
    console.error('VISITOR WORKER: failed to start', err)
  })
  aiDropOffsWorker.run().catch((err) => {
    console.error('AI DROPOFFS WORKER: failed to start', err)
  })
}

startWorker()
