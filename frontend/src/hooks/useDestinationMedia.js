import { useEffect, useRef, useState } from 'react'
import {
  fetchDestinationMedia,
  getCachedOrLocalDestinationMedia,
} from '../services/destinationMediaService'
import { formatDestinationName } from '../utils/plannerHelpers'

/**
 * Debounced destination photography hook with stale-request protection,
 * AbortController cancellation, and zero retention of previous destination images.
 */
export function useDestinationMedia(destination, destinationId = '') {
  const cleanTitle = formatDestinationName(destination)
  const syncResult = getCachedOrLocalDestinationMedia(cleanTitle, destinationId)

  const [asyncState, setAsyncState] = useState({
    forQuery: '',
    media: null,
    error: '',
  })
  const requestIdRef = useRef(0)

  useEffect(() => {
    if (syncResult) {
      return undefined
    }

    const requestId = ++requestIdRef.current
    const controller = new AbortController()

    const debounceTimer = setTimeout(async () => {
      try {
        const media = await fetchDestinationMedia(cleanTitle, {
          signal: controller.signal,
        })
        if (requestIdRef.current === requestId && !controller.signal.aborted) {
          setAsyncState({ forQuery: cleanTitle, media, error: '' })
        }
      } catch (err) {
        if (err?.name === 'AbortError') return
        if (requestIdRef.current === requestId) {
          setAsyncState({
            forQuery: cleanTitle,
            media: {
              status: 'placeholder',
              sourceType: 'none',
              image: null,
              imageAlt: '',
              region: 'Custom Destination',
              season: 'Preview Unavailable',
              title: cleanTitle,
              caption: `Unable to load destination photograph for "${cleanTitle}" right now. Simulated planning remains active.`,
              attribution: null,
            },
            error: err?.message || 'Image lookup failed',
          })
        }
      }
    }, 450)

    return () => {
      clearTimeout(debounceTimer)
      controller.abort()
    }
  }, [cleanTitle, syncResult])

  if (syncResult) {
    return {
      ...syncResult,
      isLoading: false,
      error: '',
    }
  }

  if (asyncState.forQuery === cleanTitle && asyncState.media) {
    return {
      ...asyncState.media,
      isLoading: false,
      error: asyncState.error,
    }
  }

  return {
    status: 'loading',
    sourceType: 'loading',
    image: null,
    imageAlt: '',
    region: 'Global Destination',
    season: 'Loading Preview…',
    title: cleanTitle || 'Choose a Destination',
    caption: `Searching Wikimedia Commons for ${cleanTitle || 'your destination'}…`,
    attribution: null,
    isLoading: true,
    error: '',
  }
}
