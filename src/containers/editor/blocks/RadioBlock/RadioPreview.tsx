import { Stack } from '@primitives/Stack/Stack'
import { Box } from '@primitives/Box/Box'
import { Radio } from '@primitives/Radio/Radio'
import { type FormBlock } from '@utils/store'
import {
  BlockTitleLabel,
  OptionsPreview,
} from '@/containers/editor/common-functions'

export const RadioPreview = ({
  block,
  isOverlay,
}: {
  block?: FormBlock
  isOverlay?: boolean
}) => (
  <Box className={`w-full border-0  ${isOverlay ? 'opacity-80' : ''}`}>
    <Stack gap="sm">
      <BlockTitleLabel
        block={block}
        isOverlay={isOverlay}
        defaultText="Single Choice Question"
      />
      <OptionsPreview block={block} OptionWrapper={Radio} />
    </Stack>
  </Box>
)
