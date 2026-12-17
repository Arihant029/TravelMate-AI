import {
  TripApiError,
  getApiBaseUrl,
  getOptionalAccessToken,
} from './tripApiService.js'

const DEFAULT_CONCIERGE_TIMEOUT_MS = 130000

/**
 * Calls POST /api/concierge/chat on the Express backend.
 */
export async function sendConciergeMessage(
  { message, history = [], itineraryContext = null, preferences = null, budgetSummary = null },
  {
    signal,
    timeoutMs = DEFAULT_CONCIERGE_TIMEOUT_MS,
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
    response = await fetch(`${baseUrl}/api/concierge/chat`, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        message,
        history,
        ...(itineraryContext ? { itineraryContext } : {}),
        ...(preferences ? { preferences } : {}),
        ...(budgetSummary ? { budgetSummary } : {}),
      }),
      signal: requestController.signal,
    })
  } catch (err) {
    if (timedOut) {
      throw new TripApiError(
        408,
        'REQUEST_TIMEOUT',
        'AI Concierge timed out waiting for a reply. Please try again.',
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
      data?.error?.message || 'Unable to reach AI Concierge right now.',
      data?.error?.details || null,
    )
  }

  return data
}
