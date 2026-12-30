import { Stack } from '@primitives/Stack/Stack'
import { Box } from '@primitives/Box/Box'
import { Select } from '@primitives/Select/Select'
import { type FormBlock } from '@utils/store'
import { BlockTitleLabel } from '@/containers/editor/common-functions'

export const SelectPreview = ({
  block,
  isOverlay,
}: {
  block?: FormBlock
  isOverlay?: boolean
}) => {
  const options = (block?.data?.options || ['Option 1', 'Option 2']).map(
    (option) => ({
      label: option,
      value: option,
    })
  )

  return (
    <Box className={`w-full border-0 ${isOverlay ? 'opacity-80' : ''}`}>
      <Stack gap="sm">
        <BlockTitleLabel
          block={block}
          isOverlay={isOverlay}
          defaultText="Select Menu"
        />
        <Select
          options={options}
          disabled
          className="pointer-events-none opacity-60"
        />
      </Stack>
    </Box>
  )
}
