import { AppError } from '../middleware/errorHandler.js'

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/

function getTodayISO() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function isValidCalendarDate(iso) {
  if (!ISO_DATE_RE.test(iso)) return false
  const [y, m, d] = iso.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  return (
    dt.getFullYear() === y &&
    dt.getMonth() === m - 1 &&
    dt.getDate() === d
  )
}

/**
 * Computes nights and inclusive calendar days:
 * e.g. Dec 18 to Dec 21 => 3 nights and 4 calendar days.
 */
function calculateDuration(startDate, endDate) {
  const [sy, sm, sd] = startDate.split('-').map(Number)
  const [ey, em, ed] = endDate.split('-').map(Number)
  const startMs = new Date(sy, sm - 1, sd).getTime()
  const endMs = new Date(ey, em - 1, ed).getTime()
  const nights = Math.max(0, Math.round((endMs - startMs) / 86400000))
  return {
    nights,
    durationDays: nights + 1,
  }
}

/**
 * Validates and normalizes incoming POST /api/trips/generate payloads.
 */
export function validateTripGenerationRequest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Request body must be a JSON object.',
    )
  }

  const details = {}
  const today = getTodayISO()

  const prompt = typeof body.prompt === 'string' ? body.prompt.trim() : ''
  if (prompt.length < 5 || prompt.length > 1000) {
    details.prompt = 'Prompt must be between 5 and 1000 characters.'
  }

  const departure =
    typeof body.departure === 'string' ? body.departure.trim() : ''
  if (departure.length < 2 || departure.length > 100) {
    details.departure = 'Departure location must be between 2 and 100 characters.'
  }

  const destination =
    typeof body.destination === 'string' ? body.destination.trim() : ''
  if (destination.length < 2 || destination.length > 100) {
    details.destination = 'Destination must be between 2 and 100 characters.'
  }

  const startDate =
    typeof body.startDate === 'string' ? body.startDate.trim() : ''
  if (!isValidCalendarDate(startDate)) {
    details.startDate = 'Departure date must be a valid YYYY-MM-DD date.'
  } else if (startDate < today) {
    details.startDate = 'Departure date cannot be in the past.'
  }

  const endDate =
    typeof body.endDate === 'string' ? body.endDate.trim() : ''
  if (!isValidCalendarDate(endDate)) {
    details.endDate = 'Return date must be a valid YYYY-MM-DD date.'
  } else if (startDate && isValidCalendarDate(startDate) && endDate < startDate) {
    details.endDate = 'Return date must not precede departure date.'
  }

  let durationDays = 1
  let nights = 0
  if (
    isValidCalendarDate(startDate) &&
    isValidCalendarDate(endDate) &&
    endDate >= startDate
  ) {
    const calc = calculateDuration(startDate, endDate)
    durationDays = calc.durationDays
    nights = calc.nights
    if (durationDays > 14) {
      details.endDate =
        'Trip duration is limited to 14 calendar days per generated itinerary.'
    }
  }

  const travellers = Number(body.travellers)
  if (!Number.isInteger(travellers) || travellers < 1 || travellers > 12) {
    details.travellers = 'Number of travellers must be an integer between 1 and 12.'
  }

  const budgetINR = Number(body.budgetINR)
  if (!Number.isFinite(budgetINR) || budgetINR < 5000 || budgetINR > 1000000) {
    details.budgetINR = 'Target budget must be between ₹5,000 and ₹10,00,000.'
  }

  // Interests are optional so users can skip optional preferences
  const interests = Array.isArray(body.interests)
    ? body.interests
        .filter((item) => typeof item === 'string')
        .map((item) => item.trim())
        .filter(Boolean)
        .slice(0, 10)
    : []

  const accommodation =
    typeof body.accommodation === 'string' && body.accommodation.trim()
      ? body.accommodation.trim().slice(0, 60)
      : 'AI Recommended'

  const transport =
    typeof body.transport === 'string' && body.transport.trim()
      ? body.transport.trim().slice(0, 60)
      : 'AI Recommended'

  const travelStyle =
    typeof body.travelStyle === 'string' && body.travelStyle.trim()
      ? body.travelStyle.trim().slice(0, 60)
      : ''

  const travelPace =
    typeof body.travelPace === 'string' && body.travelPace.trim()
      ? body.travelPace.trim().slice(0, 60)
      : ''

  const rawOriginalBudget = Number(body.originalTargetBudgetINR)
  const originalTargetBudgetINR =
    Number.isFinite(rawOriginalBudget) &&
    rawOriginalBudget >= 5000 &&
    rawOriginalBudget <= 1000000
      ? Math.round(rawOriginalBudget)
      : budgetINR

  let selectedTransport = null
  if (body.selectedTransport && typeof body.selectedTransport === 'object') {
    const classOrType = String(body.selectedTransport.classOrType || '').trim().slice(0, 60)
    const mode = String(body.selectedTransport.mode || '').trim().slice(0, 40)
    const tier = String(body.selectedTransport.tier || '').trim().slice(0, 30)
    const pricingBasis = String(body.selectedTransport.pricingBasis || '').trim().slice(0, 30)
    if (classOrType || mode) {
      selectedTransport = { mode, classOrType, tier, pricingBasis }
    }
  }

  const selectedAttractions = Array.isArray(body.selectedAttractions)
    ? body.selectedAttractions
        .filter((item) => typeof item === 'string')
        .map((item) => item.trim().slice(0, 80))
        .filter(Boolean)
        .slice(0, 10)
    : []

  const selectedFoodPreferences = Array.isArray(body.selectedFoodPreferences)
    ? body.selectedFoodPreferences
        .filter((item) => typeof item === 'string')
        .map((item) => item.trim().slice(0, 60))
        .filter(Boolean)
        .slice(0, 6)
    : []

  if (Object.keys(details).length > 0) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Invalid trip planning parameters.',
      details,
    )
  }

  return {
    prompt,
    departure,
    destination,
    startDate,
    endDate,
    durationDays,
    nights,
    travellers,
    budgetINR: Math.round(budgetINR),
    interests,
    accommodation,
    transport,
    travelStyle,
    travelPace,
    originalTargetBudgetINR,
    selectedTransport,
    selectedAttractions,
    selectedFoodPreferences,
    plannerBudgetEstimate: Object.fromEntries(
      ['transport', 'stays', 'attractions', 'food']
        .filter((key) => {
          const value = body.plannerBudgetEstimate?.[key]
          return typeof value === 'number' &&
            Number.isFinite(value) && value >= 0 && value <= 10000000
        })
        .map((key) => [key, body.plannerBudgetEstimate[key]])
    ),
  }
}
