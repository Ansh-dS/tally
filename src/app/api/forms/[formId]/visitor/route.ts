import { NextRequest, NextResponse } from 'next/server'
import { cacheVisitorAndEnqueueJob } from '@/lib/redis/visitor'

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0
}

export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ formId: string }> }
) {
  // 1. Parse the request body safely.
  let rawBody: unknown
  try {
    rawBody = await req.json()
  } catch {
    return NextResponse.json(
      { status: 'error', message: 'Invalid JSON payload' },
      { status: 400 }
    )
  }

  if (rawBody === null || typeof rawBody !== 'object' || Array.isArray(rawBody)) {
    return NextResponse.json(
      { status: 'error', message: 'Invalid visitor payload' },
      { status: 400 }
    )
  }

  // 2. Validate required fields and confirm the body formId matches the route parameter.
  const { formId: routeFormId } = await params
  const payload = rawBody as Record<string, unknown>
  const { visitorId, userAgent, formId, lastQuestionVisited } = payload

  if (
    !isNonEmptyString(visitorId) ||
    !isNonEmptyString(userAgent) ||
    !isNonEmptyString(formId) ||
    !isNonEmptyString(lastQuestionVisited)
  ) {
    return NextResponse.json(
      { status: 'error', message: 'Invalid visitor payload' },
      { status: 400 }
    )
  }

  if (formId !== routeFormId) {
    return NextResponse.json(
      { status: 'error', message: 'Form ID does not match route parameter' },
      { status: 400 }
    )
  }

  // 3. Cache progress in Redis and enqueue the database sync job.
  const result = await cacheVisitorAndEnqueueJob(
    { visitorId, userAgent, formId },
    lastQuestionVisited
  )

  if (result.status !== 'success') {
    return NextResponse.json(
      { status: 'error', message: result.message },
      { status: 500 }
    )
  }

  return NextResponse.json({ status: 'success' })
}
