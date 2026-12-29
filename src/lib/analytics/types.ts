import type { BlockType, FormBlock } from '@utils/store'
import type { FormInsight } from '@prisma/client'

export type { FormBlock }

export type FormBlockType =
  | 'SHORT TEXT'
  | 'EMAIL FIELD'
  | 'LONG TEXT'
  | 'SINGLE CHOICE'
  | 'MULTIPLE CHOICE'
  | 'SELECT MENU'
  | 'TOGGLE SWITCH'
  | 'ACTION BUTTON'
  | 'ALERT NOTICE'

export const DB_TYPE_TO_FORM_BLOCK_TYPE: Record<BlockType, FormBlockType> = {
  input: 'SHORT TEXT',
  email: 'EMAIL FIELD',
  textarea: 'LONG TEXT',
  textArea: 'LONG TEXT',
  radio: 'SINGLE CHOICE',
  select: 'SELECT MENU',
  checkbox: 'MULTIPLE CHOICE',
  switch: 'TOGGLE SWITCH',
  Button: 'ACTION BUTTON',
  Alert: 'ALERT NOTICE',
}

/** The value stored for a single block inside a Response.data JSON object. */
export type AnswerValue = string | number | boolean | string[]

/** Full shape of Response.data at runtime — keys are block IDs. */
export type ResponseData = Record<string, AnswerValue>

export type RechartsDataArray = Array<{ name: string; value: number }>

export type BinaryStatData = {
  trueCount: number
  falseCount: number
  total: number
  ratioString: string // e.g. "7/10"
}

export type RawTextArray = Array<{
  id: string
  value: string
  submittedAt: Date
}>

export interface FormAnalyticsSummary {
  formId: string
  totalViews: number
  totalSubmissions: number
  conversionRate: string // e.g. "42.5%"
  layout: FormBlock[]
  formInsight: FormInsight | null
  questionSummaries: Record<
    string,
    {
      blockType: FormBlockType
      questionLabel: string
      data: RechartsDataArray | BinaryStatData | RawTextArray | string[] | null
    }
  >
}
