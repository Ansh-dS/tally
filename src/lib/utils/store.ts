import { create } from 'zustand'

// types of dragables.
export type BlockType =
  | 'input'
  | 'email'
  | 'textarea'
  | 'textArea'
  | 'radio'
  | 'checkbox'
  | 'select'
  | 'switch'
  | 'Button'
  | 'Alert'

// type for each component includig the data we are storing.
export interface FormBlock {
  id: string
  type: BlockType
  label: string
  required: boolean
  data?: {
    placeholder?: string
    buttonText?: string
    severity?: string
    options?: string[] // only for some blocks
    defaultChecked?: boolean
    [key: string]: string | boolean | number | string[] | undefined // defines what the the type of key and value we can include inside data.
  }
}

export interface FormHeader {
  title?: string
  description?: string
}

export interface OtherSettings {
  saveButton: {
    isLoading: boolean
    setLoading: (loading: boolean) => void
  }
  formPassword: {
    password: string | null
    setFormPassword: (newPassword: string) => void
  }
  formExpDate: {
    expDate: Date | null
    setExpDate: (newDate: Date) => void
  }
}

export type UpdateBlockFn = (id: string, updates: Partial<FormBlock>) => void

// Store Architecture
interface FormState {
  blocks: FormBlock[]
  header: FormHeader
  // O(1) Array Operations
  addBlock: (type: BlockType, label: string) => void
  removeBlock: (id: string) => void
  updateBlock: (id: string, updates: Partial<FormBlock>) => void

  // O(n) Array Traversals
  reorderBlocks: (sourceIndex: number, targetIndex: number) => void
  setBlocks: (blocks: FormBlock[]) => void
  setTitle: (updatedTitle: string) => void
  setDescription: (updatedDescription: string) => void
}

// "& ": combines form state and other UI settings.
type storeData = FormState & OtherSettings

//  Initializing Global Store
export const useStore = create<storeData>((set) => ({
  // Initial Data Structure
  blocks: [],
  header: {
    title: '',
    description: '',
  },
  saveButton: {
    isLoading: false,
    setLoading: (loading) => {
      set((state) => ({
        saveButton: {
          ...state.saveButton,
          isLoading: loading,
        },
      }))
    },
  },
  formExpDate: {
    expDate: null,
    setExpDate: (newExpDate: Date) => {
      set((state) => ({
        formExpDate: { ...state.formExpDate, expDate: newExpDate },
      }))
    },
  },
  formPassword: {
    password: null,
    setFormPassword: (password: string) => {
      set((state) => ({ formPassword: { ...state.formPassword, password } }))
    },
  },

  // we are saying our data would be stored in an array of json where each json have the below type.
  addBlock: (type, label) => {
    // state: contains all the outputs(storeData)
    set((state) => {
      const newBlock: FormBlock = {
        id: crypto.randomUUID(), // Generates a secure, DB-ready unique ID
        type,
        label,
        required: false, // Default state
        data: {}, // Initialize the data object safely
      }

      // Add default options for choice-based blocks.
      if (['checkbox', 'radio', 'select'].includes(type)) {
        if (newBlock.data) newBlock.data.options = ['Option 1', 'Option 2']
      }

      // Push to the end of the array
      return { blocks: [...state.blocks, newBlock] }
    })
  },

  // Filter: if we return false when the id mathes then that block doesn't include in our array.
  removeBlock: (id) =>
    set((state) => ({
      blocks: state.blocks.filter((block) => block.id !== id),
    })),

  // Merges new settings (like making a field required) into an existing node:
  // we are re-writting the inside data of that block again where the id matches.
  updateBlock: (id, updates) =>
    set((state) => ({
      blocks: state.blocks.map((block) =>
        block.id === id ? { ...block, ...updates } : block
      ),
    })),

  // Move a dragged block from sourceIndex to targetIndex.
  reorderBlocks: (sourceIndex, targetIndex) =>
    set((state) => {
      // 1. Ignore out-of-bounds or no-op moves.
      if (
        sourceIndex < 0 ||
        targetIndex < 0 ||
        sourceIndex >= state.blocks.length ||
        targetIndex >= state.blocks.length ||
        sourceIndex === targetIndex
      ) {
        return state
      }

      // 2. Remove the dragged block and insert it at the target position.
      const blocks = [...state.blocks]
      const [movedBlock] = blocks.splice(sourceIndex, 1)
      blocks.splice(targetIndex, 0, movedBlock)

      return { blocks }
    }),

  // Replace all blocks when loading a form from the database.
  setBlocks: (blocks) => set({ blocks }),
  setTitle: (updatedTitle) =>
    set((state) => ({
      header: { ...state.header, title: updatedTitle },
    })),

  /*
    we are just changing the value of outputs:
      like: 
        state storeData contains "header" as an output(if hover):
          we wrote it and provide new values.  
  */
  setDescription: (updatedDescription) =>
    set((state) => ({
      header: { ...state.header, description: updatedDescription },
    })),
}))
