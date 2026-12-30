import { List } from 'lucide-react'
import { SelectPreview } from './SelectPreview'
import { SelectSettings } from './SelectSettings'

export const selectBlockDefinition = {
  label: 'Select Menu',
  icon: List,
  EditorBlockComponent: SelectPreview,
  settings: SelectSettings,
}
