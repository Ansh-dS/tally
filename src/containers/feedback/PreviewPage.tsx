'use client'
/*
    Why do we need a preview page:
    It shows exactly what the final form looks like to the regular user, 
    but with inputs disabled so the form creator can test the design.
*/

import { useState, useEffect } from 'react'
import { useParams } from 'next/navigation'
import {
  ResponsePage,
  type PreviewFormData,
} from '@/containers/feedback/ResponsePage'

export const PREVIEW_EVENTS = {
  STATE_UPDATED: 'STATE_UPDATED',
  REQUEST_INITIAL_STATE: 'REQUEST_INITIAL_STATE',
} as const

export function getPreviewChannelName(formId: string): string {
  return `tally-form-data:${formId}`
}

function getPreviewCacheKey(formId: string): string {
  return `tally-preview-form-data:${formId}`
}

// Reads the saved form data from the browser session storage
function readPreviewCache(formId: string): PreviewFormData | null {
  if (typeof window === 'undefined') return null

  try {
    const raw = window.sessionStorage.getItem(getPreviewCacheKey(formId))
    if (!raw) return null

    const cached = JSON.parse(raw) as Partial<PreviewFormData>
    if (!Array.isArray(cached.blocks)) return null

    return {
      blocks: cached.blocks,
      header: {
        title: cached.header?.title ?? '',
        description: cached.header?.description ?? '',
      },
    }
  } catch (err) {
    console.warn(`Failed to read preview cache for form '${formId}':`, err)
    return null
  }
}

// Saves the latest form data into the browser session storage
function writePreviewCache(formId: string, data: PreviewFormData) {
  // sessionStorage and can only store stringify data. 
  try {
    window.sessionStorage.setItem(
      getPreviewCacheKey(formId),
      JSON.stringify(data)
    )
  } catch (err) {
    console.warn(`Failed to write preview cache for form '${formId}':`, err)
  }
}

export default function PreviewPage() {
  const params = useParams<{ formId?: string }>()
  const formId = typeof params?.formId === 'string' ? params.formId : ''
  const [formData, setFormData] = useState<PreviewFormData | null>(null)

  useEffect(() => {
    if (!formId) return

    // 1. Load the form-scoped session cache first so the preview renders quickly.
    const cachedData = readPreviewCache(formId)
    if (cachedData) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setFormData(cachedData)
    }

    // 2. Open a BroadcastChannel scoped to this form so multiple open tabs do not collide.
    const channel = new BroadcastChannel(getPreviewChannelName(formId))

    const handleStateUpdate = (event: MessageEvent) => {
      if (event.data?.id !== PREVIEW_EVENTS.STATE_UPDATED) return
      if (!event.data?.formData) return

      const { blocks, header } = event.data.formData as Partial<PreviewFormData>

      const nextData: PreviewFormData = {
        blocks: Array.isArray(blocks) ? blocks : [],
        header: {
          title: header?.title ?? '',
          description: header?.description ?? '',
        },
      }

      setFormData(nextData)
      writePreviewCache(formId, nextData)
    }

    // 3. Attach the listener before requesting initial state so a fast reply is never missed.
    channel.addEventListener('message', handleStateUpdate)
    channel.postMessage({ id: PREVIEW_EVENTS.REQUEST_INITIAL_STATE })

    // 4. Clean up the listener and channel when the preview tab closes or formId changes.
    return () => {
      channel.removeEventListener('message', handleStateUpdate)
      channel.close()
    }
  }, [formId])

  return (
    <ResponsePage
      formData={formData}
      isDisabled={true}
      pageName="previewPage"
    />
  )
}

export const handlePreview = (formId: string) => {
  const previewUrl = `/forms/${formId}/preview`
  window.open(previewUrl, '_blank')
}
