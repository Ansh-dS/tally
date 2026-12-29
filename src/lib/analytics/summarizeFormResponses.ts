import { Prisma } from '@prisma/client'
import {
  DB_TYPE_TO_FORM_BLOCK_TYPE,
  type AnswerValue,
  type BinaryStatData,
  type FormAnalyticsSummary,
  type FormBlock,
  type RawTextArray,
  type RechartsDataArray,
  type ResponseData,
} from './types'

interface ChoiceCounts {
  kind: 'choice'
  blockType: 'SINGLE CHOICE' | 'MULTIPLE CHOICE' | 'SELECT MENU'
  blockLabel: string
  counts: Map<string, number>
}

interface ToggleCounts {
  kind: 'toggle'
  blockLabel: string
  trueCount: number
  falseCount: number
}

interface TextResponsesBucket {
  kind: 'text'
  blockType: 'SHORT TEXT' | 'EMAIL FIELD'
  blockLabel: string
  entries: RawTextArray
}

interface LongTextBucket {
  kind: 'longText'
  blockLabel: string
  strings: string[]
}

interface NonAnswerableBlock {
  kind: 'null'
  blockType: 'ACTION BUTTON' | 'ALERT NOTICE'
  blockLabel: string
}

type QuestionBucket =
  | ChoiceCounts
  | ToggleCounts
  | TextResponsesBucket
  | LongTextBucket
  | NonAnswerableBlock

function parseResponseData(raw: Prisma.JsonValue): ResponseData | null {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return null
  }
  return raw as ResponseData
}

function isAnswerValue(raw: unknown): raw is AnswerValue {
  if (
    typeof raw === 'string' ||
    typeof raw === 'number' ||
    typeof raw === 'boolean'
  ) {
    return true
  }

  return Array.isArray(raw) && raw.every((item) => typeof item === 'string')
}

function convertAnswerToBoolean(value: AnswerValue): boolean {
  return value === true || value === 'true' || value === 1 || value === 'on'
}

// Phase 1: Pre-create one empty entry per answerable block so questions with 0 answers still appear.
function createEmptyAnswerMapByQuestion(
  blocks: FormBlock[]
): Record<string, QuestionBucket> {
  const buckets: Record<string, QuestionBucket> = {}

  for (const block of blocks) {
    // 1. Skip any block whose type is not recognized in the mapping.
    const formBlockType = DB_TYPE_TO_FORM_BLOCK_TYPE[block.type]
    if (!formBlockType) continue

    // 2. Create the initial empty bucket matching this block's type.
    switch (formBlockType) {
      case 'SINGLE CHOICE':
      case 'MULTIPLE CHOICE':
      case 'SELECT MENU':
        buckets[block.id] = {
          kind: 'choice',
          blockType: formBlockType,
          blockLabel: block.label,
          counts: new Map<string, number>(),
        }
        break

      case 'TOGGLE SWITCH':
        buckets[block.id] = {
          kind: 'toggle',
          blockLabel: block.label,
          trueCount: 0,
          falseCount: 0,
        }
        break

      case 'SHORT TEXT':
      case 'EMAIL FIELD':
        buckets[block.id] = {
          kind: 'text',
          blockType: formBlockType,
          blockLabel: block.label,
          entries: [],
        }
        break

      case 'LONG TEXT':
        buckets[block.id] = {
          kind: 'longText',
          blockLabel: block.label,
          strings: [],
        }
        break

      case 'ACTION BUTTON':
      case 'ALERT NOTICE':
        buckets[block.id] = {
          kind: 'null',
          blockType: formBlockType,
          blockLabel: block.label,
        }
        break
    }
  }

  return buckets
}

// Phase 2: Group every submission's answers under the matching question ID.
function groupSubmissionAnswersByQuestion(
  buckets: Record<string, QuestionBucket>,
  submissions: { id: string; data: Prisma.JsonValue; createdAt: Date }[]
): Record<string, QuestionBucket> {
  for (const submission of submissions) {
    // 1. Parse the JSON payload and skip malformed submission rows.
    const responseData = parseResponseData(submission.data)
    if (!responseData) continue

    for (const [blockId, rawValue] of Object.entries(responseData)) {
      // 2. Skip unknown, non-answerable, or invalid answer values.
      const bucket = buckets[blockId]
      if (!bucket || bucket.kind === 'null') continue
      if (!isAnswerValue(rawValue)) continue

      // 3. Record the answer according to the bucket's kind.
      if (bucket.kind === 'choice') {
        if (Array.isArray(rawValue)) {
          for (const option of rawValue) {
            const key = String(option)
            bucket.counts.set(key, (bucket.counts.get(key) ?? 0) + 1)
          }
        } else {
          const key = String(rawValue)
          bucket.counts.set(key, (bucket.counts.get(key) ?? 0) + 1)
        }
      } else if (bucket.kind === 'toggle') {
        if (convertAnswerToBoolean(rawValue)) {
          bucket.trueCount++
        } else {
          bucket.falseCount++
        }
      } else if (bucket.kind === 'text') {
        bucket.entries.push({
          id: submission.id,
          value: String(rawValue),
          submittedAt: submission.createdAt,
        })
      } else if (bucket.kind === 'longText') {
        bucket.strings.push(String(rawValue))
      }
    }
  }

  return buckets
}

// Phase 3: Convert grouped answers into typed chart/table data preserving form order.
function convertGroupedAnswersToChartData(
  blocks: FormBlock[],
  filledBuckets: Record<string, QuestionBucket>
): FormAnalyticsSummary['questionSummaries'] {
  const questionSummaries: FormAnalyticsSummary['questionSummaries'] = {}

  for (const block of blocks) {
    // 1. Look up the filled bucket and canonical block type.
    const bucket = filledBuckets[block.id]
    if (!bucket) continue

    const formBlockType = DB_TYPE_TO_FORM_BLOCK_TYPE[block.type]
    if (!formBlockType) continue

    // 2. Shape the collected data for its chart or table view.
    let data:
      | RechartsDataArray
      | BinaryStatData
      | RawTextArray
      | string[]
      | null

    if (bucket.kind === 'choice') {
      data = Array.from(bucket.counts.entries())
        .map(([name, value]) => ({ name, value }))
        .sort((a, b) => b.value - a.value)
    } else if (bucket.kind === 'toggle') {
      const total = bucket.trueCount + bucket.falseCount
      data = {
        trueCount: bucket.trueCount,
        falseCount: bucket.falseCount,
        total,
        ratioString: `${bucket.trueCount}/${total}`,
      }
    } else if (bucket.kind === 'text') {
      data = bucket.entries
    } else if (bucket.kind === 'longText') {
      data = bucket.strings
    } else {
      data = null
    }

    // 3. Save the formatted output under the block's ID.
    questionSummaries[block.id] = {
      blockType: formBlockType,
      questionLabel: block.label,
      data,
    }
  }

  return questionSummaries
}

export function summarizeFormResponses(
  blocks: FormBlock[],
  submissions: { id: string; data: Prisma.JsonValue; createdAt: Date }[],
  totalViews: number
): Omit<FormAnalyticsSummary, 'formId' | 'layout' | 'formInsight'> {
  // 1. Guard against non-array block definitions.
  const totalSubmissions = submissions.length
  const safeBlocks = Array.isArray(blocks) ? blocks : []

  // 2. Run the three summary phases in order.
  const emptyAnswersByQuestion = createEmptyAnswerMapByQuestion(safeBlocks)
  const answersByQuestion = groupSubmissionAnswersByQuestion(
    emptyAnswersByQuestion,
    submissions
  )
  const questionSummaries = convertGroupedAnswersToChartData(
    safeBlocks,
    answersByQuestion
  )

  // 3. Compute the overall form conversion rate.
  const conversionRate =
    totalViews > 0
      ? `${((totalSubmissions / totalViews) * 100).toFixed(1)}%`
      : '0%'

  return {
    totalViews,
    totalSubmissions,
    conversionRate,
    questionSummaries,
  }
}
