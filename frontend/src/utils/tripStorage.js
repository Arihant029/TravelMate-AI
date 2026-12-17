/**
 * Browser sessionStorage helper for preserving planner inputs and the last
 * generated Gemini itinerary across page refreshes and Edit Trip navigation.
 * Never stores API keys or sensitive credentials.
 */

const SESSION_KEY = 'travelmate_planner_session_v1'

export function loadPlannerSession() {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return null
    const raw = window.sessionStorage.getItem(SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed || typeof parsed !== 'object') return null
    return parsed
  } catch {
    return null
  }
}

export function savePlannerSession(state) {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return
    const safePayload = {
      form: state.form || null,
      prompt: state.prompt || '',
      activePresetId: state.activePresetId || '',
      generatedResult: state.generatedResult || null,
      generatedSignature: state.generatedSignature || '',
      savedTripId: state.savedTripId || '',
      savedTripUpdatedAt: state.savedTripUpdatedAt || '',
      savedSignature: state.savedSignature || '',
      ownerUserId: state.ownerUserId || '',
      profileContext: state.profileContext ?? getTripProfileContext(state),
      savedAt: new Date().toISOString(),
    }
    window.sessionStorage.setItem(SESSION_KEY, JSON.stringify(safePayload))
  } catch {
    // Ignore storage quota or private-mode errors
  }
}

export function clearPlannerSession() {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return
    window.sessionStorage.removeItem(SESSION_KEY)
  } catch {
    // Ignore
  }
}


export function isSessionOwnedBy(session, currentUserId = '') {
  if (!session || typeof session !== 'object') return false
  const owner = String(session.ownerUserId || '').trim()
  if (!owner) return true
  const active = String(currentUserId || '').trim()
  return Boolean(active) && owner === active
}

export function loadPlannerSessionForUser(
  currentUserId = '',
  { authLoading = false } = {},
) {
  const session = loadPlannerSession()
  if (!session) return null
  if (authLoading) return session
  if (!isSessionOwnedBy(session, currentUserId)) {
    clearPlannerSession()
    return null
  }
  return session
}

export function getTripProfileContext(state) {
  if (state?.profileContext) return state.profileContext

  let request = state?.generatedResult?.request || {}

  try {
    if (state?.generatedSignature) {
      request = JSON.parse(state.generatedSignature) || request
    }
  } catch {
    // Fall back to the stored request
  }

  const travelStyle = request.travelStyle || ''
  const travelPace = request.travelPace || ''

  return travelStyle || travelPace
    ? { travelStyle, travelPace }
    : null
}