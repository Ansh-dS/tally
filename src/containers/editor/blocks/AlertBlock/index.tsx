import { AlertCircle } from 'lucide-react'
import { Alert } from '@primitives/Alert/Alert'
import { Stack } from '@primitives/Stack/Stack'
import { Box } from '@primitives/Box/Box'
import { type FormBlock } from '@utils/store'
import { BlockTitleLabel } from '@/containers/editor/common-functions'
import { AlertSettings } from './AlertSettings'

type AlertSeverity = 'info' | 'success' | 'warning' | 'error'

function resolveAlertSeverity(rawSeverity?: string): AlertSeverity {
  if (
    rawSeverity === 'success' ||
    rawSeverity === 'warning' ||
    rawSeverity === 'error'
  ) {
    return rawSeverity
  }
  return 'info'
}

function AlertEditorBlock({
  block,
  isOverlay,
}: {
  block?: FormBlock
  isOverlay?: boolean
}) {
  // Default values if the block is just being dragged from the sidebar
  const severity = resolveAlertSeverity(block?.data?.severity)
  const message =
    block?.data?.placeholder || 'This is an informational alert block.'
  const label = block?.label || 'Alert Title'

  return (
    <Box className={`w-full border-0 ${isOverlay ? 'opacity-80' : ''}`}>
      <Stack gap="sm">
        <BlockTitleLabel
          block={block}
          isOverlay={isOverlay}
          defaultText={label}
        />

        <Alert
          severity={severity}
          className="w-full pointer-events-none transition-all"
        >
          {message}
        </Alert>
      </Stack>
    </Box>
  )
}

export const alertBlockDefinition = {
  label: 'Alert Notice',
  icon: AlertCircle,
  EditorBlockComponent: AlertEditorBlock,
  settings: AlertSettings,
}
