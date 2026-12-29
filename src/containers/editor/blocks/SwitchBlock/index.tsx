import { ToggleLeft } from 'lucide-react'
import { Switch } from '@primitives/Switch/Switch'
import { Box } from '@primitives/Box/Box'
import { type FormBlock } from '@utils/store'
import { BlockTitleLabel } from '@/containers/editor/common-functions'
import { SwitchSettings } from './SwitchSettings'

function SwitchEditorBlock({
  block,
  isOverlay,
}: {
  block?: FormBlock
  isOverlay?: boolean
}) {
  return (
    <Box
      className={`flex items-center justify-between w-full border-0  ${isOverlay ? 'opacity-80' : ''}`}
    >
      <BlockTitleLabel
        block={block}
        isOverlay={isOverlay}
        defaultText="Toggle Question"
      />
      <Switch
        checked={block?.data?.defaultChecked || false}
        disabled
        className="pointer-events-none"
      />
    </Box>
  )
}

export const switchBlockDefinition = {
  label: 'Toggle Switch',
  icon: ToggleLeft,
  EditorBlockComponent: SwitchEditorBlock,
  settings: SwitchSettings,
}
