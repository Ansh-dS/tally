import { Mail } from 'lucide-react'
import { Input } from '@primitives/Input/Input'
import { Stack } from '@primitives/Stack/Stack'
import { Box } from '@primitives/Box/Box'
import { type FormBlock } from '@utils/store'
import { BlockTitleLabel } from '@/containers/editor/common-functions'
import { EmailSettings } from './EmailSettings'

function EmailEditorBlock({
  block,
  isOverlay,
}: {
  block?: FormBlock
  isOverlay?: boolean
}) {
  return (
    <Box className={`w-full border-0  ${isOverlay ? 'opacity-80' : ''}`}>
      <Stack gap="sm">
        <BlockTitleLabel
          block={block}
          isOverlay={isOverlay}
          defaultText="Email Address"
        />
        <Input
          type="email"
          placeholder={block?.data?.placeholder || 'name@example.com'}
          readOnly
          className="pointer-events-none opacity-60"
        />
      </Stack>
    </Box>
  )
}

export const emailBlockDefinition = {
  label: 'Email Field',
  icon: Mail,
  EditorBlockComponent: EmailEditorBlock,
  settings: EmailSettings,
}
