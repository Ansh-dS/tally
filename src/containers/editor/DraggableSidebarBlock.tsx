'use client'

import { useDraggable } from '@dnd-kit/react'
import { Box } from '@primitives/Box/Box'
import { Text } from '@primitives/Text/Text'
import { BlockType } from '@utils/store'
import { EDITOR_BLOCK_DEFINITIONS } from './blocks/editorBlockDefinitions'

interface DraggableSidebarBlockProps {
  type: BlockType
}

// Returns a draggable sidebar block wrapped around a card.
export function DraggableSidebarBlock({ type }: DraggableSidebarBlockProps) {
  const blockConfig = EDITOR_BLOCK_DEFINITIONS[type]

  // NEW API: 'isDragging' is now 'isDragSource'
  const { ref, isDragSource } = useDraggable({
    id: `sidebar-${type}`, // sidebar drag handle ID only; not saved as a block.id
    data: {
      type,
      isNewSidebarBlock: true, // marks this drag as a new sidebar block rather than a canvas reorder
    },
  })

  const Icon = blockConfig.icon

  return (
    <Box
      ref={ref} // ref: callback funciton which we provide to our dragable.
      className={`
        group flex flex-col items-center justify-center gap-2 
        rounded-lg border border-transparent p-3 
        cursor-grab active:cursor-grabbing 
        hover:bg-action-ghost-hover hover:border-border/50 
        transition-all duration-200 select-none
        ${isDragSource ? 'opacity-40 scale-95 shadow-sm' : 'opacity-100'}
      `}
    >
      {/* Icon color transitions on hover for better affordance */}
      <Icon
        size={20}
        className="text-fg-secondary transition-colors duration-200 group-hover:text-fg-primary"
      />
      <Text
        variant="caption"
        weight="medium" // Changed from normal to medium
        className="text-fg-secondary/90 tracking-wide select-none" // Increased opacity/brightness
      >
        {blockConfig.label}
      </Text>
    </Box>
  )
}
