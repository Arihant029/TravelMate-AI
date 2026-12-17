import { isSupabaseConfigured, supabase } from '../lib/supabaseClient.js'

const DEFAULT_API_BASE_URL = 'http://localhost:5000'
const DEFAULT_GENERATE_TIMEOUT_MS = 125000

export async function getOptionalAccessToken(client = supabase) {
  if (!isSupabaseConfigured || !client) return ''
  try {
    const { data, error } = await client.auth.getSession()
    if (error || !data?.session?.access_token) return ''
    return String(data.session.access_token).trim()
  } catch {
    return ''
  }
}

export function getApiBaseUrl() {
  const raw =
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL
      ? import.meta.env.VITE_API_BASE_URL
      : DEFAULT_API_BASE_URL
  return String(raw).replace(/\/+$/, '')
}

export class TripApiError extends Error {
  constructor(status, code, message, details = null) {
    super(message)
    this.name = 'TripApiError'
    this.status = status
    this.code = code
    this.details = details
  }
}

export async function fetchBackendHealth({ signal } = {}) {
  const baseUrl = getApiBaseUrl()
  const res = await fetch(`${baseUrl}/api/health`, { signal })
  if (!res.ok) {
    throw new TripApiError(res.status, 'HEALTH_CHECK_FAILED', 'Backend health check failed.')
  }
  return res.json()
}

/**
 * Calls POST /api/trips/generate on the Express backend to generate
 * a structured Gemini AI itinerary.
 */
export async function generateTripItinerary(
  payload,
  {
    signal,
    timeoutMs = DEFAULT_GENERATE_TIMEOUT_MS,
    getAccessToken = getOptionalAccessToken,
  } = {},
) {
  const baseUrl = getApiBaseUrl()
  const requestController = new AbortController()
  let timedOut = false

  const onExternalAbort = () => requestController.abort()
  if (signal) {
    if (signal.aborted) {
      requestController.abort()
    } else {
      signal.addEventListener('abort', onExternalAbort, { once: true })
    }
  }

  const timeoutHandle =
    Number.isFinite(timeoutMs) && timeoutMs > 0
      ? setTimeout(() => {
          timedOut = true
          requestController.abort()
        }, timeoutMs)
      : null

  const token = await getAccessToken()
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }

  let response
  try {
    response = await fetch(`${baseUrl}/api/trips/generate`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: requestController.signal,
    })
  } catch (err) {
    if (timedOut) {
      throw new TripApiError(
        408,
        'REQUEST_TIMEOUT',
        'Itinerary generation timed out waiting for the server. Please try again.',
      )
    }
    if (err?.name === 'AbortError') throw err
    throw new TripApiError(
      0,
      'NETWORK_ERROR',
      `Could not reach the backend server at ${baseUrl}. Ensure the backend is running and retry.`,
    )
  } finally {
    if (timeoutHandle !== null) clearTimeout(timeoutHandle)
    if (signal) signal.removeEventListener('abort', onExternalAbort)
  }

  let data = null
  try {
    data = await response.json()
  } catch {
    throw new TripApiError(
      response.status,
      'INVALID_SERVER_RESPONSE',
      'Received an invalid response from the backend server.',
    )
  }

  if (!response.ok) {
    throw new TripApiError(
      response.status,
      data?.error?.code || 'REQUEST_FAILED',
      data?.error?.message || 'Failed to generate itinerary.',
      data?.error?.details || null,
    )
  }

  return data
}
