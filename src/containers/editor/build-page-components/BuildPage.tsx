'use client'
import { useEffect, useState } from 'react'
import type { ComponentProps } from 'react'
import { DragDropProvider, DragOverlay } from '@dnd-kit/react'
import { useStore } from '@utils/store'
import { EDITOR_BLOCK_DEFINITIONS } from '../blocks/editorBlockDefinitions'
import { BlockType } from '@utils/store'
import EditorCanvas, { CANVAS_DROPZONE_ID } from './EditorCanvas'
import { EditorSidebar } from './EditorSidebar'
import { EditorForm } from '@utils/data-fetchers'
import { AuthorizedUser } from '@actions/dashboard'

import { Box } from '@primitives/Box/Box'
import { Stack } from '@primitives/Stack/Stack'
import { Text } from '@primitives/Text/Text'
import { Sidebar } from '@primitives/Sidebar/Sidebar'
import { EmptyState } from '@primitives/EmptyState/EmptyState'

type DragStartHandler = NonNullable<
  ComponentProps<typeof DragDropProvider>['onDragStart']
>
type DragEndHandler = NonNullable<
  ComponentProps<typeof DragDropProvider>['onDragEnd']
>

interface BuildPageInput {
  form: EditorForm | null
  user: AuthorizedUser
}
export default function BuildPage({ form, user }: BuildPageInput) {
  // Store the block type being dragged so DragOverlay can render its ghost preview.
  const [draggedBlockType, setDraggedBlockType] = useState<BlockType | null>(
    null
  )
  const [isCollapsed, setCollapsed] = useState(false)

  // zustand store.
  const blocks = useStore((state) => state.blocks)
  const setBlocks = useStore((state) => state.setBlocks)
  const setTitle = useStore((state) => state.setTitle)
  const setDescription = useStore((state) => state.setDescription)
  const addBlock = useStore((state) => state.addBlock)
  const reorderBlocks = useStore((state) => state.reorderBlocks)
  const updateBlock = useStore((state) => state.updateBlock) // New: Needed for the settings to save changes
  const [selectedBlockId, setSelectedBlockId] = useState<string | null>(null) // New:

  // New: Find the actual block object from the store
  const selectedBlock = blocks.find((b) => b.id === selectedBlockId)
  const formId = !form ? 'new' : form.id
  // New:Get the correct Settings component from the definitions map
  const SettingsComponent = selectedBlock
    ? EDITOR_BLOCK_DEFINITIONS[selectedBlock.type].settings
    : null
  const DraggedEditorBlock = draggedBlockType
    ? EDITOR_BLOCK_DEFINITIONS[draggedBlockType].EditorBlockComponent
    : null

  useEffect(() => {
    if (form != null) {
      const parsedBlocks =
        typeof form.blocks === 'string'
          ? JSON.parse(form.blocks) // Json.parse: converts string to Json.
          : form.blocks
      setBlocks(parsedBlocks)
      setTitle(form.title)
      if (form.description) setDescription(form.description)
    }
  }, [form, setBlocks, setTitle, setDescription])

  // Show the matching block preview in DragOverlay when a drag starts.
  const handleDragStart: DragStartHandler = (event) => {
    const rawBlockType = event.operation.source?.data?.type
    if (
      typeof rawBlockType === 'string' &&
      rawBlockType in EDITOR_BLOCK_DEFINITIONS
    ) {
      setDraggedBlockType(rawBlockType as BlockType)
    }
  }

  // Handle dropping a new palette block or reordering an existing canvas block.
  const handleDragEnd: DragEndHandler = (event) => {
    // 1. Read drag source and target, and clear the active overlay preview.
    const source = event.operation.source
    const target = event.operation.target
    const targetId = target?.id == null ? null : String(target.id)
    setDraggedBlockType(null)

    if (!targetId) return

    // 2. Add a new block when a sidebar block is dropped on the canvas or another block.
    const isNewSidebarBlock = Boolean(source?.data?.isNewSidebarBlock)
    if (isNewSidebarBlock) {
      const rawBlockType = source?.data?.type
      if (
        typeof rawBlockType !== 'string' ||
        !(rawBlockType in EDITOR_BLOCK_DEFINITIONS)
      ) {return}
      const validBlockType = rawBlockType as BlockType

      const isDroppedOnCanvas =
        targetId === CANVAS_DROPZONE_ID ||
        blocks.some((block) => block.id === targetId)

      if (!isDroppedOnCanvas) return

      addBlock(validBlockType, EDITOR_BLOCK_DEFINITIONS[validBlockType].label)
      return
    }

    // 3. Reorder existing canvas blocks when both source and target exist on the canvas.
    if (!source?.id) return
    const sourceId = String(source.id)
    const sourceIndex = blocks.findIndex((block) => block.id === sourceId)
    const targetIndex = blocks.findIndex((block) => block.id === targetId)

    if (sourceIndex >= 0 && targetIndex >= 0) {
      reorderBlocks(sourceIndex, targetIndex)
    }
  }

  return (
    /* Second element*/
    <Stack
      direction="horizontal"
      className="w-full flex-1 h-[calc(100vh-4rem)] min-w-0 overflow-hidden border-0"
    >
      <DragDropProvider onDragStart={handleDragStart} onDragEnd={handleDragEnd}>
        {/*i. leftmost sidebar (hidden on mobile) */}
        <Box className="hidden md:flex h-full border-0">
          <EditorSidebar />
        </Box>
        {/* Passed the setter to Canvas so clicking a block updates the ID */}
        {/*ii. canvas component */}
        <EditorCanvas
          onSelectBlock={setSelectedBlockId}
          selectedBlockId={selectedBlockId}
          formId={formId}
        />

        <DragOverlay>
          {DraggedEditorBlock ? (
            <Box className="opacity-80 border-0 shadow-2xl scale-105 cursor-grabbing pointer-events-none bg-surface-base rounded-md">
              <DraggedEditorBlock isOverlay={true} />
            </Box>
          ) : null}
        </DragOverlay>
      </DragDropProvider>

      {/*iii. THE NEW RIGHT SIDEBAR (SETTINGS SHEET) - hidden on mobile */}
      <Box className="hidden md:flex h-full border-0">
        <Sidebar
          variant="glass"
          layout="docked"
          collapsed={isCollapsed}
          size={'narrow'}
          collapseMode="hide"
          className="sticky border-0 bg-surface-sunken/80"
          position="right"
          showToggle={true}
          onToggle={() => {
            setCollapsed(!isCollapsed)
          }}
          header={
            <Text variant="body" weight="bold" className="py-s pr-s">
              Block Settings
            </Text>
          }
          children={
            selectedBlock && SettingsComponent ? (
              <Stack gap="sm" className="p-m">
                {/* Render the specific settings component for the clicked block */}
                <SettingsComponent
                  block={selectedBlock}
                  updateBlock={updateBlock}
                />
              </Stack>
            ) : (
              <Box className="h-full border-0 flex items-center ">
                <EmptyState
                  title="No Block Selected"
                  variant="minimal"
                  className="select-none"
                />
              </Box>
            )
          }
        />
      </Box>
    </Stack>
  )
}
