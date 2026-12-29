import { InsightType } from '../prompts'
import { groqResponse } from '../llms/groq'
import { ApiResponse, errorResponse } from '@/lib/utils/apiResponse'
export type llmModels = 'Gemini' | 'Groq' | 'OpenAi' | 'Grok'

export interface AiInputs {
  question?: string | null
  modelName: llmModels
  featureType: InsightType
  data?: unknown
}

type ProviderRequest<T> = () => Promise<T>

// Route AI insight requests to the selected LLM provider.
export async function aiResponse({
  question,
  modelName,
  featureType,
  data,
}: AiInputs) {
  if (!question) question = ''

  switch (modelName) {
    case 'Groq':
      return await runProviderSafely(() =>
        groqResponse({
          featureType: featureType,
          questionAsked: question,
          data: data,
        })
      )
    case 'Gemini':
    case 'Grok':
    case 'OpenAi':
      return errorResponse({
        statusCode: 501,
        message: `LLM provider '${modelName}' is not implemented yet.`,
      })
  }
}

async function runProviderSafely<T>(
  runRequest: ProviderRequest<T>
): Promise<Partial<ApiResponse> | null> {
  try {
    const response = (await runRequest()) as Partial<ApiResponse>
    return response
  } catch (err) {
    console.error('AI provider request failed:', err)
    return errorResponse({
      message:
        err instanceof Error
          ? err.message
          : 'Unexpected error while calling the AI provider.',
    })
  }
}
