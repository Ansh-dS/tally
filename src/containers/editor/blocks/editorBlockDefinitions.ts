import React from 'react'
import {
  type BlockType,
  type FormBlock,
  type UpdateBlockFn,
} from '@utils/store'

import { inputBlockDefinition } from './InputBlock'
import { textAreaBlockDefinition } from './TextAreaBlock'
import { emailBlockDefinition } from './EmailBlock'
import { switchBlockDefinition } from './SwitchBlock'
import { buttonBlockDefinition } from './ButtonBlock'
import { alertBlockDefinition } from './AlertBlock'
import { radioBlockDefinition } from './RadioBlock'
import { checkboxBlockDefinition } from './CheckboxBlock'
import { selectBlockDefinition } from './SelectBlock'

export type EditorBlockComponentProps = {
  block?: FormBlock
  isOverlay?: boolean
}

export type EditorBlockDefinition = {
  label: string
  icon: React.ComponentType<{ size?: number; className?: string }>
  EditorBlockComponent: React.ComponentType<EditorBlockComponentProps>
  settings: React.ComponentType<{
    block: FormBlock
    updateBlock: UpdateBlockFn
  }>
}

// Lookup map of editor metadata, preview component, and settings panel for each block type.
export const EDITOR_BLOCK_DEFINITIONS: Record<
  BlockType,
  EditorBlockDefinition
> = {
  input: inputBlockDefinition,
  textArea: textAreaBlockDefinition,
  textarea: textAreaBlockDefinition,
  email: emailBlockDefinition,
  radio: radioBlockDefinition,
  checkbox: checkboxBlockDefinition,
  select: selectBlockDefinition,
  switch: switchBlockDefinition,
  Button: buttonBlockDefinition,
  Alert: alertBlockDefinition,
}
