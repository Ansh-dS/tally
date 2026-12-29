'use server'

/**
 * action/analytics.ts
 *
 * Server Action: getFormAnalytics
 *
 * Fetches a Form (blocks + submissions) and the total visitor count in
 * parallel, then delegates aggregation to the pure reducer.
 */

import { prismaClient } from '@db/client'
import { getAuthorizedUser } from '@actions/dashboard'
import { summarizeFormResponses } from '@/lib/analytics/summarizeFormResponses'
import type { FormAnalyticsSummary, FormBlock } from '@/lib/analytics/types'
import type {
  FormQualitativeInsight,
  RechartsDataPoint,
  SentimentDataPoint,
  AiFormQualitativeSummary,
} from '@/lib/ai/inputsAndOutputs'
import { aiResponse, type llmModels } from '@/lib/ai/chooseAi/llmProvider'

const VALID_SENTIMENTS = new Set(['Positive', 'Neutral', 'Negative'])

// Check that every item has a string name and numeric value for Recharts.
function isRechartsDataPointArray(val: unknown): val is RechartsDataPoint[] {
  return (
    Array.isArray(val) &&
    val.every(
      (item) =>
        item !== null &&
        typeof item === 'object' &&
        typeof (item as Record<string, unknown>).name === 'string' &&
        typeof (item as Record<string, unknown>).value === 'number'
    )
  )
}

// Check that there are exactly 3 unique entries: Positive, Neutral, and Negative.
function isSentimentDataPointArray(val: unknown): val is SentimentDataPoint[] {
  if (!Array.isArray(val) || val.length !== 3) {
    return false
  }

  const seenNames = new Set<string>()

  for (const item of val) {
    if (item === null || typeof item !== 'object') return false
    const record = item as Record<string, unknown>
    if (
      typeof record.name !== 'string' ||
      !VALID_SENTIMENTS.has(record.name) ||
      typeof record.value !== 'number'
    ) {
      return false
    }
    seenNames.add(record.name)
  }

  return seenNames.size === 3
}

// Validate the parsed JSON returned by the LLM before saving or rendering it.
function parseFormQualitativeInsight(
  raw: unknown
): FormQualitativeInsight | null {
  if (raw === null || typeof raw !== 'object' || Array.isArray(raw)) {
    return null
  }

  const obj = raw as Record<string, unknown>

  if (
    typeof obj.executiveSummary !== 'string' ||
    !isRechartsDataPointArray(obj.intentTags) ||
    !isSentimentDataPointArray(obj.sentimentSplit)
  ) {
    return null
  }

  return {
    executiveSummary: obj.executiveSummary,
    intentTags: obj.intentTags,
    sentimentSplit: obj.sentimentSplit,
  }
}

// Internal helper shared by server actions so each request authenticates once.
async function fetchFormAnalyticsForUser(
  formId: string,
  userId: string
): Promise<FormAnalyticsSummary> {
  // 1. Fetch form, submissions, and total visitor count in parallel.
  const [form, totalViews] = await Promise.all([
    prismaClient.form.findUnique({
      where: {
        id: formId,
        userId, // ownership guard
      },
      select: {
        id: true,
        blocks: true,
        formInsight: true,
        submissions: {
          orderBy: { createdAt: 'desc' },
          select: {
            id: true,
            data: true,
            createdAt: true,
          },
        },
      },
    }),
    prismaClient.formVisitor.count({
      where: { formId },
    }),
  ])

  // 2. Return an empty result if the form does not exist or belongs to another user.
  if (!form) {
    return {
      formId,
      totalViews,
      totalSubmissions: 0,
      conversionRate: '0%',
      layout: [],
      formInsight: null,
      questionSummaries: {},
    }
  }

  // 3. Aggregate submissions via the pure reducer and attach the real form ID.
  const blocks = form.blocks as unknown as FormBlock[]
  const result = summarizeFormResponses(blocks, form.submissions, totalViews)

  return {
    ...result,
    formId: form.id,
    layout: blocks,
    formInsight: form.formInsight,
  }
}

/**
 * getFormAnalytics
 *
 * Fetches a Form by ID (ownership-checked) and returns a fully typed
 * FormAnalyticsSummary.
 */
export async function getFormAnalytics(
  formId: string,
  path: string = '/forms'
): Promise<FormAnalyticsSummary> {
  const user = await getAuthorizedUser(path)
  return fetchFormAnalyticsForUser(formId, user.id)
}

// ─────────────────────────────────────────────────────────────────────────────
// AI processing action for LONG TEXT blocks
// ─────────────────────────────────────────────────────────────────────────────

/**
 * getFormLongTextInsights
 *
 * Feeds the raw string responses from a specific LONG TEXT block into the
 * Groq AI router and returns a validated FormQualitativeInsight.
 *
 * Composes on top of getFormAnalytics — no extra DB query needed.
 *
 * @param formId    The CUID of the form.
 * @param blockId   The ID of the LONG TEXT block to analyse.
 * @param modelName The LLM provider to use (defaults to 'Groq').
 * @param path      The calling Next.js route path for auth.
 */
export async function getFormLongTextInsights(
  formId: string,
  blockId: string,
  modelName: llmModels = 'Groq',
  path: string = '/forms'
): Promise<AiFormQualitativeSummary> {
  // 1. Authenticate once and fetch the form's aggregated analytics.
  const user = await getAuthorizedUser(path)
  const aggregation = await fetchFormAnalyticsForUser(formId, user.id)

  // 2. Locate the target block and verify it is a LONG TEXT block.
  const blockEntry = aggregation.questionSummaries[blockId]

  if (!blockEntry) {
    return {
      status: 'error',
      data: null,
      message: `Block '${blockId}' not found in form '${formId}'.`,
    }
  }

  if (blockEntry.blockType !== 'LONG TEXT') {
    return {
      status: 'error',
      data: null,
      message: `Block '${blockId}' is of type '${blockEntry.blockType}', not 'LONG TEXT'. Only LONG TEXT blocks can be analysed with this action.`,
    }
  }

  // 3. Validate that aggregated block data is an array of strings before calling the LLM.
  const rawResponsesData = blockEntry.data ?? []
  const isValidStringArray =
    Array.isArray(rawResponsesData) &&
    rawResponsesData.every((item): item is string => typeof item === 'string')

  if (!isValidStringArray) {
    return {
      status: 'error',
      data: null,
      message: `Block '${blockId}' returned invalid response data — expected an array of strings.`,
    }
  }

  // 4. Return early if no long-text responses exist yet.
  if (rawResponsesData.length === 0) {
    return {
      status: 'success',
      data: null,
      message: 'No long-text responses collected for this block yet.',
    }
  }

  // 5. Call the LLM provider router with the question label and raw responses.
  const llmResponse = await aiResponse({
    modelName,
    featureType: 'FORM_QUALITATIVE_INSIGHTS',
    data: {
      questionId: blockId,
      questionLabel: blockEntry.questionLabel,
      rawResponses: rawResponsesData,
    },
  })

  if (llmResponse == null) {
    return {
      status: 'error',
      data: null,
      message:
        'The AI router returned null — the LLM provider may be unavailable or not yet implemented.',
    }
  }

  if (llmResponse.status !== 'success' || !llmResponse.data) {
    return {
      status: 'error',
      data: null,
      message: llmResponse.message ?? 'AI analysis failed with an unknown error.',
    }
  }

  // 6. Validate the parsed LLM JSON against FormQualitativeInsight.
  const insight = parseFormQualitativeInsight(llmResponse.data)

  if (!insight) {
    return {
      status: 'error',
      data: null,
      message:
        'The LLM returned a malformed response — expected { executiveSummary, intentTags[], sentimentSplit[] }.',
    }
  }

  // 7. Atomically merge this block's insight into PostgreSQL so concurrent runs do not overwrite each other.
  try {
    const insightPatch = JSON.stringify({ [blockId]: insight })
    const now = new Date()

    await prismaClient.$executeRaw`
      INSERT INTO "form_insights" ("id", "formId", "globalSummary", "lastAnalyzedAt")
      VALUES (${crypto.randomUUID()}, ${formId}, ${insightPatch}::jsonb, ${now})
      ON CONFLICT ("formId") DO UPDATE SET
        "globalSummary" = COALESCE("form_insights"."globalSummary", '{}'::jsonb) || ${insightPatch}::jsonb,
        "lastAnalyzedAt" = ${now}
    `
  } catch (persistErr) {
    console.error(
      `Failed to persist FormInsight to database for form '${formId}':`,
      persistErr
    )
    return {
      status: 'success',
      data: insight,
      message:
        'Insights were generated, but could not be saved to the database cache.',
    }
  }

  return {
    status: 'success',
    data: insight,
    message: '',
  }
}
