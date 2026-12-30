import { AlignLeft } from 'lucide-react'
import { TextArea } from '@primitives/TextArea/TextArea'
import { Stack } from '@primitives/Stack/Stack'
import { Box } from '@primitives/Box/Box'
import { type FormBlock } from '@utils/store'
import { BlockTitleLabel } from '@/containers/editor/common-functions'
import { TextAreaSettings } from './TextAreaSettings'

function TextAreaEditorBlock({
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
          defaultText="Long Text Question"
        />
        <TextArea
          placeholder={block?.data?.placeholder || 'Write your answer here...'}
          readOnly
          rows={3}
          className="pointer-events-none opacity-60"
        />
      </Stack>
    </Box>
  )
}

export const textAreaBlockDefinition = {
  label: 'Long Text',
  icon: AlignLeft,
  EditorBlockComponent: TextAreaEditorBlock,
  settings: TextAreaSettings,
}
