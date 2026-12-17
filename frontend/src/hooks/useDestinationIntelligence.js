import { useCallback, useEffect, useRef, useState } from 'react'
import { geocodeDestination } from '../services/geocodingService'
import { fetchDestinationWeather } from '../services/weatherService'
import { formatDestinationName } from '../utils/plannerHelpers'

/**
 * Reusable debounced hook resolving worldwide destination coordinates
 * (Open-Meteo Geocoding) and live weather (Open-Meteo Forecast) with
 * stale-request protection and retry support.
 */
export function useDestinationIntelligence(destination) {
  const cleanQuery = formatDestinationName(destination)
  const [reloadToken, setReloadToken] = useState(0)
  const [state, setState] = useState({
    forQuery: '',
    status: 'idle', // idle | loading | ready | not_found | error
    location: null,
    weather: null,
    error: '',
  })

  const requestIdRef = useRef(0)

  const retry = useCallback(() => {
    setReloadToken((n) => n + 1)
  }, [])

  useEffect(() => {
    if (!cleanQuery || cleanQuery.length < 2) {
      return undefined
    }

    const requestId = ++requestIdRef.current
    const controller = new AbortController()

    const timer = setTimeout(async () => {
      try {
        setState((prev) => ({
          ...prev,
          forQuery: cleanQuery,
          status: 'loading',
          error: '',
        }))

        const geo = await geocodeDestination(cleanQuery, {
          signal: controller.signal,
        })

        if (requestIdRef.current !== requestId || controller.signal.aborted) {
          return
        }

        if (geo.status !== 'found') {
          setState({
            forQuery: cleanQuery,
            status: 'not_found',
            location: null,
            weather: null,
            error: '',
          })
          return
        }

        const weather = await fetchDestinationWeather(
          geo.latitude,
          geo.longitude,
          { signal: controller.signal },
        )

        if (requestIdRef.current !== requestId || controller.signal.aborted) {
          return
        }

        setState({
          forQuery: cleanQuery,
          status: 'ready',
          location: geo,
          weather,
          error: '',
        })
      } catch (err) {
        if (err?.name === 'AbortError') return
        if (requestIdRef.current === requestId) {
          setState({
            forQuery: cleanQuery,
            status: 'error',
            location: null,
            weather: null,
            error: err?.message || 'Unable to load live destination data.',
          })
        }
      }
    }, 450)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [cleanQuery, reloadToken])

  if (!cleanQuery || cleanQuery.length < 2) {
    return {
      status: 'idle',
      location: null,
      weather: null,
      error: '',
      retry,
    }
  }

  if (state.forQuery !== cleanQuery) {
    return {
      status: 'loading',
      location: null,
      weather: null,
      error: '',
      retry,
    }
  }

  return {
    status: state.status,
    location: state.location,
    weather: state.weather,
    error: state.error,
    retry,
  }
}
