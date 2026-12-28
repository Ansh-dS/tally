import { NextRequest, NextResponse } from 'next/server'
import { prismaClient } from '@db/client'

export async function GET(request: NextRequest) {
  const authHeader = request.headers.get('authorization')
  const expectedToken = process.env.METRICS_TOKEN

  // Secure endpoint if METRICS_TOKEN is configured
  if (expectedToken && authHeader !== `Bearer ${expectedToken}`) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const clientWithMetrics = prismaClient as unknown as {
      $metrics?: {
        prometheus: () => Promise<string>
        json: () => Promise<unknown>
      }
    }

    if (typeof clientWithMetrics.$metrics?.prometheus === 'function') {
      const prometheusData = await clientWithMetrics.$metrics.prometheus()
      return new NextResponse(prometheusData, {
        status: 200,
        headers: {
          'Content-Type': 'text/plain; version=0.0.4; charset=utf-8',
        },
      })
    }

    // Fallback telemetry when engine metrics are unavailable in driver adapter mode
    const memoryUsage = process.memoryUsage()
    const uptimeSeconds = process.uptime()

    const fallbackMetrics = [
      '# HELP process_uptime_seconds Process uptime in seconds.',
      '# TYPE process_uptime_seconds gauge',
      `process_uptime_seconds ${uptimeSeconds.toFixed(2)}`,
      '# HELP process_resident_memory_bytes Resident memory size in bytes.',
      '# TYPE process_resident_memory_bytes gauge',
      `process_resident_memory_bytes ${memoryUsage.rss}`,
      '# HELP process_heap_used_bytes Process heap used in bytes.',
      '# TYPE process_heap_used_bytes gauge',
      `process_heap_used_bytes ${memoryUsage.heapUsed}`,
      '# HELP prisma_client_initialized 1 if prismaClient is initialized.',
      '# TYPE prisma_client_initialized gauge',
      'prisma_client_initialized 1',
    ].join('\n')

    return new NextResponse(fallbackMetrics, {
      status: 200,
      headers: {
        'Content-Type': 'text/plain; version=0.0.4; charset=utf-8',
      },
    })
  } catch (error) {
    return NextResponse.json(
      {
        error: 'Failed to collect metrics',
        details: error instanceof Error ? error.message : String(error),
      },
      { status: 500 }
    )
  }
}
