import { Box } from '@primitives/Box/Box'
import { Text } from '@primitives/Text/Text'
import { Stack } from '@primitives/Stack/Stack'
import { Input } from '@primitives/Input/Input'
import { Button } from '@primitives/Button/Button'
import { Checkbox } from '@primitives/Checkbox/Checkbox'
import { Radio } from '@primitives/Radio/Radio'
import { Select } from '@primitives/Select/Select'
import { Switch } from '@primitives/Switch/Switch'
import { Alert } from '@primitives/Alert/Alert'
import { TextArea } from '@primitives/TextArea/TextArea'
import { FormBlock } from '@utils/store'
import type { FieldValues, UseFormRegister } from 'react-hook-form'
import {
  cacheVisitorAndEnqueueJob,
  type VisitorTokenInput,
} from '@/lib/redis/visitor'

// use registor here:
export function LiveFormBlock({
  block,
  disabled = false,
  questionNumber,
  register,
  visitorDetails,
}: {
  block: FormBlock
  disabled?: boolean
  questionNumber: number
  register?: UseFormRegister<FieldValues>
  visitorDetails: VisitorTokenInput | null
}) {
  const { type, label, required, data } = block

  function sendLastVisitedQuestionToRedis() {
    if (!visitorDetails?.visitorId) return
    void cacheVisitorAndEnqueueJob(visitorDetails, `q${questionNumber}`)
  }

  function registerAnswers() {
    if (!register) return {}

    return { ...register(`q${questionNumber}`, { required }) }
  }

  const fieldLabel = (
    <Stack
      direction="horizontal"
      align="start"
      className="mb-s bg-transparent mt-1"
    >
      <Text variant="subheader" weight="bold" color="primary">
        {label || 'Untitled Question'}
      </Text>
      {required && (
        <Text color="accent" className="ml-1">
          *
        </Text>
      )}
    </Stack>
  )

  const containerClass = `w-full border-0 bg-transparent ${disabled ? 'cursor-not-allowed' : ''}`

  // 2. The Switch Statement: Routing to the correct UI component
  switch (type) {
    // if type is 'input' or 'email' then use same return.
    case 'input':
    case 'email':
      return (
        <Box className={containerClass}>
          {fieldLabel}
          <Input
            {...registerAnswers()}
            size={'md'}
            placeholder={data?.placeholder || 'Your answer'}
            disabled={disabled}
            onBlur={() => {
              sendLastVisitedQuestionToRedis()
            }}
          />
        </Box>
      )

    case 'textarea':
    case 'textArea':
      return (
        <Box className={containerClass}>
          {fieldLabel}
          <TextArea
            placeholder={data?.placeholder || 'Your long answer'}
            rows={4}
            disabled={disabled}
            {...registerAnswers()}
            onBlur={() => {
              sendLastVisitedQuestionToRedis()
            }}
          />
        </Box>
      )

    case 'checkbox':
      return (
        <Box className={containerClass}>
          {fieldLabel}
          <Stack gap="sm">
            {(data?.options || ['Option 1']).map((opt, idx) => (
              <Checkbox
                {...registerAnswers()}
                key={idx}
                value={opt}
                label={opt}
                disabled={disabled}
                onBlur={() => {
                  sendLastVisitedQuestionToRedis()
                }}
              />
            ))}
          </Stack>
        </Box>
      )

    case 'radio':
      return (
        <Box className={containerClass}>
          {fieldLabel}
          <Stack gap="sm">
            {(data?.options || ['Option 1']).map((opt, idx) => (
              <Radio
                {...registerAnswers()}
                key={idx}
                value={opt}
                label={opt}
                disabled={disabled}
                onBlur={() => {
                  sendLastVisitedQuestionToRedis()
                }}
              />
            ))}
          </Stack>
        </Box>
      )

    case 'select': {
      // map needs array, but data.options could be undefined so checking it.
      const rawOptions = Array.isArray(data?.options)
        ? data.options
        : ['Select an option']
      const selectOptions: Array<{ label: string; value: string | number }> =
        rawOptions.map((option) => ({
          label: String(option),
          value: String(option),
        }))

      return (
        <Box className={containerClass}>
          {fieldLabel}
          <Select
            {...registerAnswers()}
            options={selectOptions}
            disabled={disabled}
            onBlur={() => {
              sendLastVisitedQuestionToRedis()
            }}
          />
        </Box>
      )
    }

    case 'switch':
      return (
        <Box className={containerClass}>
          <Stack
            direction="horizontal"
            className="justify-between"
            align="center"
          >
            {fieldLabel}
            <Switch
              {...registerAnswers()}
              defaultChecked={data?.defaultChecked || false}
              disabled={disabled}
              onBlur={() => {
                sendLastVisitedQuestionToRedis()
              }}
            />
          </Stack>
        </Box>
      )

    case 'Button':
      return (
        <Box
          className={`w-full pt-4 border-0 px-m bg-transparent ${disabled ? 'cursor-not-allowed' : ''}`}
        >
          <Button
            variant="primary"
            size="md"
            fullWidth
            disabled={disabled}
            type="button"
          >
            {/* Buttons use children, not placeholder */}
            {data?.buttonText || 'Submit'}
          </Button>
        </Box>
      )

    case 'Alert':
      return (
        <Box className={containerClass}>
          <Alert
            severity={
              (data?.severity as
                | 'error'
                | 'info'
                | 'success'
                | 'warning'
                | undefined) || 'info'
            }
          >
            {/* Alerts usually wrap their text as children */}
            {(() => {
              const sev =
                (data?.severity as
                  | 'error'
                  | 'info'
                  | 'success'
                  | 'warning'
                  | undefined) || 'info'

              const severityToTextColor: Record<string, string> = {
                error: 'danger',
                info: 'info',
                success: 'success',
                warning: 'warning',
              }

              const textColor = (severityToTextColor[sev] || 'info') as
                | 'danger'
                | 'info'
                | 'success'
                | 'warning'
                | 'primary'

              return (
                <Text
                  className="text-sm font-medium leading-relaxed"
                  color={textColor}
                >
                  {data?.placeholder || 'Please note this information.'}
                </Text>
              )
            })()}
          </Alert>
        </Box>
      )

    default:
      // Fallback for unknown block types to prevent crashing
      return null
  }
}
