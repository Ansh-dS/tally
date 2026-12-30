import { CheckSquare } from 'lucide-react'
import { CheckboxPreview } from './CheckboxPreview'
import { CheckboxSettings } from './CheckboxSettings'

export const checkboxBlockDefinition = {
  label: 'Multiple Choice',
  icon: CheckSquare,
  EditorBlockComponent: CheckboxPreview,
  settings: CheckboxSettings,
}
