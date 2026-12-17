export function isTransient503Error(error) {
  if (!error || error?.name === 'AbortError') return false

  const status = Number(error?.status || error?.statusCode || error?.code)
  const msg = String(error?.message || '').toLowerCase()

  if (
    status === 400 ||
    status === 401 ||
    status === 403 ||
    status === 404 ||
    status === 429
  ) {
    return false
  }

  if (
    msg.includes('api_key_invalid') ||
    msg.includes('api key not valid') ||
    msg.includes('permission_denied') ||
    msg.includes('unauthorized') ||
    msg.includes('resource_exhausted') ||
    msg.includes('rate limit') ||
    msg.includes('quota')
  ) {
    return false
  }

  return (
    status === 503 ||
    String(error?.code || '').toUpperCase() === 'UNAVAILABLE' ||
    msg.includes('503') ||
    msg.includes('unavailable') ||
    msg.includes('high demand')
  )
}

function raceWithDeadline(operation, deadlineMs) {
  const remainingMs = deadlineMs - Date.now()
  if (remainingMs <= 0) {
    const abortErr = new Error('Gemini request timed out')
    abortErr.name = 'AbortError'
    return Promise.reject(abortErr)
  }

  const promise = operation()
  let timeoutHandle = null
  const timeoutPromise = new Promise((_, reject) => {
    timeoutHandle = setTimeout(() => {
      const abortErr = new Error('Gemini request timed out')
      abortErr.name = 'AbortError'
      reject(abortErr)
    }, remainingMs)
  })

  return Promise.race([promise, timeoutPromise]).finally(() => {
    if (timeoutHandle !== null) clearTimeout(timeoutHandle)
  })
}

function waitAbortable(delayMs, deadlineMs) {
  const cappedMs = Math.min(delayMs, Math.max(0, deadlineMs - Date.now()))
  if (cappedMs <= 0) return Promise.resolve()
  return new Promise((resolve) => {
    setTimeout(resolve, cappedMs)
  })
}

/**
 * Executes a Gemini SDK call within an overall timeout deadline, performing at
 * most one retry with exponential backoff + jitter for transient HTTP 503 /
 * UNAVAILABLE errors. Never retries auth, quota, validation, or malformed errors.
 */
export async function executeWithGeminiRetry(
  operation,
  { timeoutMs = 90000, baseDelayMs = 600, random = Math.random } = {},
) {
  const deadlineMs = Date.now() + Math.max(10, Number(timeoutMs) || 90000)

  try {
    return await raceWithDeadline(operation, deadlineMs)
  } catch (firstError) {
    if (!isTransient503Error(firstError)) {
      throw firstError
    }

    const jitterFactor = 1 + Math.max(0, Math.min(1, random())) * 0.5
    const backoffMs = Math.round(baseDelayMs * jitterFactor)
    const remainingMs = deadlineMs - Date.now()

    if (remainingMs <= backoffMs + 10) {
      const abortErr = new Error('Gemini request timed out')
      abortErr.name = 'AbortError'
      throw abortErr
    }

    await waitAbortable(backoffMs, deadlineMs)

    if (Date.now() >= deadlineMs) {
      const abortErr = new Error('Gemini request timed out')
      abortErr.name = 'AbortError'
      throw abortErr
    }

    return await raceWithDeadline(operation, deadlineMs)
  }
}
