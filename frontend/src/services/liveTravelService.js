import {
  getApiBaseUrl,
  getOptionalAccessToken,
  TripApiError,
} from './tripApiService.js'

const LIVE_TRAVEL_TIMEOUT_MS = 20000

async function postLiveTravelSearch(
  endpoint,
  payload,
  label,
  {
    signal,
    timeoutMs = LIVE_TRAVEL_TIMEOUT_MS,
    getAccessToken = getOptionalAccessToken,
    bypassFlag = false,
  } = {},
) {
  const liveEnabled =
    bypassFlag ||
    (typeof import.meta !== 'undefined' &&
      import.meta.env?.VITE_ENABLE_LIVE_TRAVEL === 'true')
  if (!liveEnabled) {
    throw new TripApiError(
      503,
      'LIVE_TRAVEL_DISABLED',
      `Live ${label} search is disabled in this environment. Showing estimated options instead.`,
    )
  }
  const baseUrl = getApiBaseUrl()
  const controller = new AbortController()
  let timedOut = false

  const onExternalAbort = () => controller.abort()
  if (signal) {
    if (signal.aborted) {
      controller.abort()
    } else {
      signal.addEventListener('abort', onExternalAbort, { once: true })
    }
  }

  const timeoutHandle =
    Number.isFinite(timeoutMs) && timeoutMs > 0
      ? setTimeout(() => {
          timedOut = true
          controller.abort()
        }, timeoutMs)
      : null

  const token = await getAccessToken()
  const headers = {
    'Content-Type': 'application/json',
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  }

  let response
  try {
    response = await fetch(`${baseUrl}${endpoint}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    })
  } catch (err) {
    if (timeoutHandle) clearTimeout(timeoutHandle)
    if (signal) signal.removeEventListener('abort', onExternalAbort)

    if (timedOut) {
      throw new TripApiError(
        504,
        'LIVE_PROVIDER_TIMEOUT',
        `Live ${label} search timed out. Showing estimated options instead.`,
      )
    }
    if (err?.name === 'AbortError') {
      throw err
    }
    throw new TripApiError(
      502,
      'LIVE_PROVIDER_UNAVAILABLE',
      `Unable to reach the live ${label} service. Showing estimated options instead.`,
    )
  }

  if (timeoutHandle) clearTimeout(timeoutHandle)
  if (signal) signal.removeEventListener('abort', onExternalAbort)

  let data = null
  try {
    data = await response.json()
  } catch {
    data = null
  }

  if (!response.ok) {
    const code = data?.error?.code || 'LIVE_PROVIDER_ERROR'
    const message =
      data?.error?.message ||
      (response.status === 429
        ? `Live ${label} search quota reached. Please try again later.`
        : `Live ${label} search failed. Showing estimated options instead.`)
    throw new TripApiError(response.status, code, message, data?.error?.details || null)
  }

  return data
}

/**
 * Calls POST /api/live/flights/search on the Express backend.
 * Preserves freshness metadata (meta.isLive, meta.cached, meta.observedAt).
 */
export function searchLiveFlightsApi(payload, options) {
  return postLiveTravelSearch('/api/live/flights/search', payload, 'flight', options)
}

/**
 * Calls POST /api/live/hotels/search on the Express backend.
 * Preserves freshness metadata (meta.isLive, meta.cached, meta.observedAt).
 */
export function searchLiveHotelsApi(payload, options) {
  return postLiveTravelSearch('/api/live/hotels/search', payload, 'hotel', options)
}
