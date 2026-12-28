import 'dotenv/config'
import { Queue, QueueEvents, Worker } from 'bullmq'
import { redisOptions } from '../src/lib/redis/redis-connection'

const QUEUE_NAME = process.env.BENCHMARK_QUEUE || 'benchmark-insights-queue'
const TOTAL_JOBS = Number(process.env.BENCHMARK_JOB_COUNT) || 1000
const WORKER_CONCURRENCY = Number(process.env.BENCHMARK_CONCURRENCY) || 20
const USE_EXTERNAL_WORKER = process.env.EXTERNAL_WORKER === 'true'

interface JobTiming {
  enqueuedAt: number
  startedAt?: number
  completedAt?: number
}

async function runQueueBenchmark() {
  console.log(`\n========================================`)
  console.log(`  BullMQ Telemetry Benchmark Harness`)
  console.log(`========================================`)
  console.log(`Queue name: "${QUEUE_NAME}"`)
  console.log(`Total jobs: ${TOTAL_JOBS}`)
  console.log(`Worker concurrency: ${WORKER_CONCURRENCY}`)
  console.log(
    `Worker mode: ${USE_EXTERNAL_WORKER ? 'External worker' : 'Embedded telemetry worker'}`
  )
  console.log(`Redis target: ${redisOptions.host}:${redisOptions.port}\n`)

  const queue = new Queue(QUEUE_NAME, {
    connection: redisOptions,
    defaultJobOptions: {
      removeOnComplete: true,
      removeOnFail: true,
    },
  })

  const queueEvents = new QueueEvents(QUEUE_NAME, {
    connection: redisOptions,
  })

  // Start embedded worker unless configured to use an existing standalone worker
  let benchmarkWorker: Worker | null = null
  if (!USE_EXTERNAL_WORKER) {
    benchmarkWorker = new Worker(
      QUEUE_NAME,
      async (job) => {
        // Simulate real worker workload: JSON deserialization + simulated async DB/AI processing
        const payload = job.data
        if (!payload) throw new Error('Missing job payload')
        // 2ms simulated I/O cycle
        await new Promise((resolve) => setTimeout(resolve, 2))
        return { success: true, processedAt: Date.now() }
      },
      {
        connection: redisOptions,
        concurrency: WORKER_CONCURRENCY,
      }
    )
  }

  const jobTimings = new Map<string, JobTiming>()
  const enqueueWaitTimes: number[] = []
  const executionTimes: number[] = []

  let completedJobsCount = 0
  let failedJobsCount = 0

  await queueEvents.waitUntilReady()

  const benchmarkCompletion = new Promise<void>((resolve) => {
    queueEvents.on('active', ({ jobId }) => {
      const now = Date.now()
      const timing = jobTimings.get(jobId)

      if (timing) {
        timing.startedAt = now
        const enqueueWaitTime = now - timing.enqueuedAt
        enqueueWaitTimes.push(enqueueWaitTime)
      }
    })

    queueEvents.on('completed', ({ jobId }) => {
      const now = Date.now()
      const timing = jobTimings.get(jobId)

      if (timing && timing.startedAt) {
        timing.completedAt = now
        const executionTime = now - timing.startedAt
        executionTimes.push(executionTime)
      }

      completedJobsCount += 1
      checkCompletion()
    })

    queueEvents.on('failed', ({ jobId, failedReason }) => {
      console.error(`Job ${jobId} failed: ${failedReason}`)
      failedJobsCount += 1
      checkCompletion()
    })

    function checkCompletion() {
      if (completedJobsCount + failedJobsCount >= TOTAL_JOBS) {
        resolve()
      }
    }
  })

  // 1. Enqueue Phase
  console.log(`Pushing ${TOTAL_JOBS} mock jobs to Redis...`)
  const enqueueStartTime = Date.now()

  const jobPromises: Promise<unknown>[] = []
  for (let index = 1; index <= TOTAL_JOBS; index += 1) {
    const jobId = `bench-job-${index}-${Date.now()}`
    const enqueuedAt = Date.now()

    jobTimings.set(jobId, { enqueuedAt })

    jobPromises.push(
      queue.add(
        'process-submission',
        {
          formId: 'bench-form-id',
          submissionIndex: index,
          answers: { rating: 5, feedback: 'Telemetry benchmark run' },
          timestamp: new Date().toISOString(),
        },
        { jobId }
      )
    )
  }

  await Promise.all(jobPromises)
  const enqueueDurationMs = Date.now() - enqueueStartTime
  const enqueueRate = (TOTAL_JOBS / (enqueueDurationMs / 1000)).toFixed(2)

  console.log(
    `✓ Enqueued ${TOTAL_JOBS} jobs in ${enqueueDurationMs}ms (${enqueueRate} jobs/sec).`
  )
  console.log('Processing jobs through worker pool...')

  // 2. Processing Phase
  const processingStartTime = Date.now()
  await benchmarkCompletion
  const totalProcessingDurationMs = Date.now() - processingStartTime

  // 3. Calculation & Reporting
  const averageWaitTime = calculateAverage(enqueueWaitTimes)
  const p95WaitTime = calculatePercentile(enqueueWaitTimes, 95)
  const averageExecutionTime = calculateAverage(executionTimes)
  const p95ExecutionTime = calculatePercentile(executionTimes, 95)
  const workerThroughput = (
    completedJobsCount /
    (totalProcessingDurationMs / 1000)
  ).toFixed(2)

  console.log('\n========================================')
  console.log('         QUEUE BENCHMARK RESULTS        ')
  console.log('========================================')
  console.log(`Jobs Completed:           ${completedJobsCount} / ${TOTAL_JOBS}`)
  console.log(`Jobs Failed:              ${failedJobsCount}`)
  console.log(
    `Total Processing Time:    ${(totalProcessingDurationMs / 1000).toFixed(2)}s`
  )
  console.log(`Worker Throughput:        ${workerThroughput} jobs/sec`)
  console.log(`Queue Wait Time (Avg):    ${averageWaitTime.toFixed(2)} ms`)
  console.log(`Queue Wait Time (P95):    ${p95WaitTime.toFixed(2)} ms`)
  console.log(`Execution Time (Avg):     ${averageExecutionTime.toFixed(2)} ms`)
  console.log(`Execution Time (P95):     ${p95ExecutionTime.toFixed(2)} ms`)
  console.log('========================================\n')

  // Cleanup
  if (benchmarkWorker) {
    await benchmarkWorker.close()
  }
  await queue.close()
  await queueEvents.close()
  process.exit(0)
}

function calculateAverage(values: number[]): number {
  if (values.length === 0) return 0
  const total = values.reduce((sum, value) => sum + value, 0)
  return total / values.length
}

function calculatePercentile(values: number[], percentile: number): number {
  if (values.length === 0) return 0
  const sorted = [...values].sort((a, b) => a - b)
  const index = Math.ceil((percentile / 100) * sorted.length) - 1
  return sorted[Math.max(0, index)]
}

runQueueBenchmark().catch((error) => {
  console.error('Benchmark failed with error:', error)
  process.exit(1)
})
