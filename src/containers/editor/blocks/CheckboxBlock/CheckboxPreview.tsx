import { Stack } from '@primitives/Stack/Stack'
import { Box } from '@primitives/Box/Box'
import { Checkbox } from '@primitives/Checkbox/Checkbox'
import { type FormBlock } from '@utils/store'
import {
  BlockTitleLabel,
  OptionsPreview,
} from '@/containers/editor/common-functions'

export const CheckboxPreview = ({
  block,
  isOverlay,
}: {
  block?: FormBlock
  isOverlay?: boolean
}) => (
  <Box className={`w-full border-0 ${isOverlay ? 'opacity-80' : ''}`}>
    <Stack gap="sm">
      <BlockTitleLabel
        block={block}
        isOverlay={isOverlay}
        defaultText="Multiple Choice Question"
      />
      <OptionsPreview block={block} OptionWrapper={Checkbox} />
    </Stack>
  </Box>
)
