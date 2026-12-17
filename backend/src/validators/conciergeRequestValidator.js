import { AppError } from '../middleware/errorHandler.js'

const MAX_MESSAGE_LEN = 1000
const MAX_HISTORY_ITEMS = 8
const MAX_HISTORY_TEXT_LEN = 600
const MAX_ARRAY_ITEMS = 8

function cleanString(value, maxLen = 120) {
  if (typeof value !== 'string') return ''
  return value.trim().replace(/\s+/g, ' ').slice(0, maxLen)
}

function cleanPositiveNumber(value) {
  const num = Number(value)
  if (!Number.isFinite(num) || num < 0) return null
  return Math.round(num * 100) / 100
}

function sanitizeItineraryContext(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null

  const context = {}
  const tripTitle = cleanString(raw.tripTitle, 120)
  const destination = cleanString(raw.destination, 100)
  const departure = cleanString(raw.departure, 100)
  const startDate = cleanString(raw.startDate, 20)
  const endDate = cleanString(raw.endDate, 20)

  if (tripTitle) context.tripTitle = tripTitle
  if (destination) context.destination = destination
  if (departure) context.departure = departure
  if (startDate) context.startDate = startDate
  if (endDate) context.endDate = endDate

  const durationDays = cleanPositiveNumber(raw.durationDays)
  const nights = cleanPositiveNumber(raw.nights)
  const travellers = cleanPositiveNumber(raw.travellers)
  if (durationDays !== null && durationDays > 0) context.durationDays = durationDays
  if (nights !== null) context.nights = nights
  if (travellers !== null && travellers > 0) context.travellers = travellers

  if (Array.isArray(raw.highlights)) {
    const highlights = raw.highlights
      .map((item) => cleanString(item, 100))
      .filter(Boolean)
      .slice(0, 5)
    if (highlights.length > 0) context.highlights = highlights
  }

  if (Array.isArray(raw.days)) {
    const daysSummary = raw.days
      .filter((d) => d && typeof d === 'object')
      .slice(0, 10)
      .map((d) => {
        const slots = {}
        for (const slotKey of ['morning', 'afternoon', 'evening']) {
          const attraction = cleanString(d[slotKey]?.attraction, 80)
          if (attraction) slots[slotKey] = attraction
        }
        return {
          dayNumber: Number(d.dayNumber) || undefined,
          theme: cleanString(d.theme, 80),
          slots,
          stops: Object.values(slots),
        }
      })
      .filter((d) => d.theme || d.stops.length > 0)
    if (daysSummary.length > 0) context.daysSummary = daysSummary
  }

  return Object.keys(context).length > 0 ? context : null
}

function sanitizePreferences(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null

  const prefs = {}
  if (Array.isArray(raw.interests)) {
    const interests = raw.interests
      .map((item) => cleanString(item, 40))
      .filter(Boolean)
      .slice(0, MAX_ARRAY_ITEMS)
    if (interests.length > 0) prefs.interests = interests
  }

  for (const key of ['accommodation', 'transport', 'travelStyle', 'travelPace']) {
    const val = cleanString(raw[key], 60)
    if (val) prefs[key] = val
  }

  return Object.keys(prefs).length > 0 ? prefs : null
}

function sanitizeBudgetSummary(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null

  const summary = {}
  for (const key of [
    'targetBudgetINR',
    'estimatedTotalINR',
    'actualSpentINR',
    'remainingINR',
  ]) {
    const val = cleanPositiveNumber(raw[key])
    if (val !== null) summary[key] = val
  }

  for (const key of ['estimatedRemainingINR', 'overallOverspendINR']) {
    const val = cleanPositiveNumber(raw[key])
    if (val !== null) summary[key] = val
  }

  const labels = {
    stays: 'Stays',
    transport: 'Transport',
    food: 'Food & Dining',
    activities: 'Activities',
    miscellaneous: 'Miscellaneous',
  }

  if (Array.isArray(raw.categories)) {
    summary.categories = raw.categories
      .slice(0, 5)
      .filter((cat) => cat && Object.hasOwn(labels, cat.key))
      .map((cat) => {
        const item = {
          key: cat.key,
          label: labels[cat.key],
        }

        const statuses = [
          'Normal', 'Approaching limit',
          'Fully utilised', 'Over budget',
        ]

        if (statuses.includes(cat.status)) {
          item.status = cat.status
        }

        for (const key of [
          'estimatedINR',
          'actualINR',
          'remainingINR',
          'overspendINR',
        ]) {
          if (typeof cat[key] !== 'number') continue
          const val = cleanPositiveNumber(cat[key])
          if (val !== null) item[key] = val
        }

        return item
      })
  }

  const status = cleanString(raw.status, 40)
  if (status) summary.status = status

  return Object.keys(summary).length > 0 ? summary : null
}

/**
 * Validates and sanitizes POST /api/concierge/chat payloads.
 * Strips personal identifiers and bounds context size before calling Gemini.
 */
export function validateConciergeChatRequest(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.')
  }

  const errors = {}
  const message = cleanString(body.message, MAX_MESSAGE_LEN)
  if (!message) {
    errors.message = 'Message must be a non-empty string (1–1000 characters).'
  }

  let history = []
  if (body.history !== undefined) {
    if (!Array.isArray(body.history)) {
      errors.history = 'Conversation history must be an array.'
    } else {
      history = body.history
        .filter((item) => item && typeof item === 'object')
        .map((item) => ({
          role: item.role === 'assistant' ? 'assistant' : 'user',
          content: cleanString(item.content, MAX_HISTORY_TEXT_LEN),
        }))
        .filter((item) => item.content.length > 0)
        .slice(-MAX_HISTORY_ITEMS)
    }
  }

  if (Object.keys(errors).length > 0) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Invalid concierge chat request.',
      errors,
    )
  }

  return {
    message,
    history,
    itineraryContext: sanitizeItineraryContext(body.itineraryContext),
    preferences: sanitizePreferences(body.preferences),
    budgetSummary: sanitizeBudgetSummary(body.budgetSummary),
  }
}
