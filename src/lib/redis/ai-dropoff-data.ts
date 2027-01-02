import { prismaClient } from '@db/client'
import { handleQueryError } from '../db/query-error'

export interface QuestionStat {
  questionKey: string
  questionLabel: string
  droppedCount: number
}

export interface FormStat {
  formId: string
  formTitle: string
  totalFormDropOffs: number
  questionsDetail: QuestionStat[]
}

export interface WorkspaceStats {
  status: 'success' | 'failed' | 'error'
  userId: string
  totalWorkspaceDropOffs: number
  forms: FormStat[]
}

//  formID => { formTitle=> {questionKey=> actualQestion}}
type FormMetaMap = Map<string, { title: string; labelMap: Map<string, string> }>

function buildQuestionLabelMap(
  formId: string,
  rawBlocks: unknown
): Map<string, string> {
  // 1. Parse raw blocks JSON into an array (it may already be parsed by Prisma).
  let parsedBlocks: unknown[] = []

  if (Array.isArray(rawBlocks)) {
    parsedBlocks = rawBlocks
  } else if (typeof rawBlocks === 'string') {
    try {
      const decoded = JSON.parse(rawBlocks)
      if (Array.isArray(decoded)) {
        parsedBlocks = decoded
      }
    } catch (err) {
      console.error(`Failed to parse blocks JSON for form '${formId}':`, err)
    }
  }

  // 2. Map positional keys (q1, q2, ...) to each block's question label.
  const labelMap = new Map<string, string>()

  for (let index = 0; index < parsedBlocks.length; index++) {
    const block = parsedBlocks[index]
    if (
      block !== null &&
      typeof block === 'object' &&
      typeof (block as Record<string, unknown>).label === 'string'
    ) {
      const label = (block as Record<string, unknown>).label as string
      if (label.length > 0) {
        labelMap.set(`q${index + 1}`, label)
      }
    }
  }

  return labelMap
}

async function buildDropOffFormMetadataMapForUser(
  userId: string,
  oneDayAgo: Date
): Promise<{ allowedForms: string[]; formsDetail: FormMetaMap }> {
  // 1. Fetch only forms owned by this user that had unsubmitted visitors in the last 24 hours.
  const userForms = await prismaClient.form.findMany({
    where: {
      userId,
      formVisitors: {
        some: {
          hasSubmitted: false,
          createdAt: { gte: oneDayAgo },
        },
      },
    },
    select: { id: true, title: true, blocks: true },
  })

  // 2. Build the allowed form ID list and question-label lookup map for each form.
  const formsDetail: FormMetaMap = new Map()
  const allowedForms: string[] = []

  for (const form of userForms) {
    allowedForms.push(form.id)
    const labelMap = buildQuestionLabelMap(form.id, form.blocks)
    formsDetail.set(form.id, { title: form.title, labelMap })
  }

  return { allowedForms, formsDetail }
}

async function countUnsubmittedVisitorsByQuestion(
  allowedFormIds: string[],
  oneDayAgo: Date
) {
  return prismaClient.formVisitor.groupBy({
    by: ['formId', 'lastVisitedQuestion'],
    where: {
      formId: { in: allowedFormIds },
      hasSubmitted: false,
      createdAt: { gte: oneDayAgo },
    },
    _count: { _all: true },
  })
}

type GroupedDropOffRow = Awaited<
  ReturnType<typeof countUnsubmittedVisitorsByQuestion>
>[number]

function buildSortedFormBreakdown(
  rawGroupedDropOffs: GroupedDropOffRow[],
  formsDetail: FormMetaMap
): { totalWorkspaceDropOffs: number; formsBreakdown: FormStat[] } {
  // 1. Group drop-off counts under each form with human-readable question labels.
  const questionStatsByFormId: Record<string, QuestionStat[]> = {}
  let totalWorkspaceDropOffs = 0

  for (const dropOffGroup of rawGroupedDropOffs) {
    const count = dropOffGroup._count?._all ?? 0
    totalWorkspaceDropOffs += count

    const formDetail = formsDetail.get(dropOffGroup.formId)
    const questionLabel =
      formDetail?.labelMap.get(dropOffGroup.lastVisitedQuestion) ||
      `Field Code: ${dropOffGroup.lastVisitedQuestion}`

    if (!questionStatsByFormId[dropOffGroup.formId]) {
      questionStatsByFormId[dropOffGroup.formId] = []
    }

    questionStatsByFormId[dropOffGroup.formId].push({
      questionKey: dropOffGroup.lastVisitedQuestion,
      questionLabel,
      droppedCount: count,
    })
  }

  // 2. Build the sorted breakdown, excluding forms that had zero drop-offs today.
  const formsBreakdown: FormStat[] = []

  formsDetail.forEach((formMeta, formId) => {
    const questionsDetail = questionStatsByFormId[formId] || []
    let totalFormDropOffs = 0
    for (const questionStat of questionsDetail) {
      totalFormDropOffs += questionStat.droppedCount
    }

    if (totalFormDropOffs === 0) return

    questionsDetail.sort((a, b) => b.droppedCount - a.droppedCount)

    formsBreakdown.push({
      formId,
      formTitle: formMeta.title,
      totalFormDropOffs,
      questionsDetail,
    })
  })

  formsBreakdown.sort((a, b) => b.totalFormDropOffs - a.totalFormDropOffs)

  return { totalWorkspaceDropOffs, formsBreakdown }
}

export async function getUserDropOffCountsLast24h(
  userId: string
): Promise<WorkspaceStats> {
  try {
    const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000)

    // 1. Load only the user's forms that had unsubmitted visitors in the last 24 hours.
    const { allowedForms, formsDetail } =
      await buildDropOffFormMetadataMapForUser(userId, oneDayAgo)
    if (allowedForms.length === 0) {
      return { status: 'success', userId, totalWorkspaceDropOffs: 0, forms: [] }
    }

    // 2. Count unsubmitted visitor drop-offs from the last 24 hours grouped by form and question.
    const rawGroupedDropOffs = await countUnsubmittedVisitorsByQuestion(
      allowedForms,
      oneDayAgo
    )

    // 3. Shape and sort the final per-form breakdown.
    const { totalWorkspaceDropOffs, formsBreakdown } = buildSortedFormBreakdown(
      rawGroupedDropOffs,
      formsDetail
    )

    return {
      status: 'success',
      userId,
      totalWorkspaceDropOffs,
      forms: formsBreakdown,
    }
  } catch (err) {
    // 4. Log structured database errors and return an error summary payload.
    const queryError = handleQueryError(err, 'src/lib/redis/ai-dropoff-data')
    console.error('getUserDropOffCountsLast24h error', {
      ...queryError,
      userId,
    })

    return { status: 'error', userId, totalWorkspaceDropOffs: 0, forms: [] }
  }
}
