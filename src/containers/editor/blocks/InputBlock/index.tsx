import { Type } from 'lucide-react'
import { Input } from '@primitives/Input/Input'
import { Stack } from '@primitives/Stack/Stack'
import { Box } from '@primitives/Box/Box'
import { type FormBlock } from '@utils/store'
import { BlockTitleLabel } from '@/containers/editor/common-functions'
import { InputSettings } from './InputSettings'

function InputEditorBlock({
  block,
  isOverlay,
}: {
  block?: FormBlock
  isOverlay?: boolean
}) {
  return (
    <Box className={`w-full border-0 ${isOverlay ? 'opacity-80' : ''}`}>
      <Stack gap="sm">
        <BlockTitleLabel
          block={block}
          isOverlay={isOverlay}
          defaultText="Short Text Question"
        />
        <Input
          placeholder={block?.data?.placeholder || 'Short text answer'}
          readOnly
          className="pointer-events-none opacity-60"
        />
      </Stack>
    </Box>
  )
}

export const inputBlockDefinition = {
  label: 'Short Text',
  icon: Type,
  EditorBlockComponent: InputEditorBlock,
  settings: InputSettings,
}
