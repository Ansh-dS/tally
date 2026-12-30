import { MousePointer2 } from 'lucide-react'
import { Button } from '@primitives/Button/Button'
import { Stack } from '@primitives/Stack/Stack'
import { Box } from '@primitives/Box/Box'
import { type FormBlock } from '@utils/store'
import { BlockTitleLabel } from '@/containers/editor/common-functions'
import { ButtonSettings } from './ButtonSettings'

function ButtonEditorBlock({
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
          defaultText="Submit Action"
        />
        <Button
          variant="primary"
          size="md"
          className="w-full pointer-events-none shadow-md"
        >
          {block?.data?.buttonText || 'Submit'}
        </Button>
      </Stack>
    </Box>
  )
}

export const buttonBlockDefinition = {
  label: 'Action Button',
  icon: MousePointer2,
  EditorBlockComponent: ButtonEditorBlock,
  settings: ButtonSettings,
}
