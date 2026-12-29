import { CircleDot } from 'lucide-react'
import { RadioPreview } from './RadioPreview'
import { RadioSettings } from './RadioSettings'

export const radioBlockDefinition = {
  label: 'Single Choice',
  icon: CircleDot,
  EditorBlockComponent: RadioPreview,
  settings: RadioSettings,
}
