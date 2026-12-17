import { AppError } from '../middleware/errorHandler.js'

const TIME_SLOT_SCHEMA = {
  type: 'object',
  properties: {
    timeWindow: { type: 'string', description: 'e.g. 08:30 AM – 11:30 AM' },
    activity: { type: 'string', description: 'Concise activity title' },
    attraction: { type: 'string', description: 'Specific place or area name' },
    estimatedCostINR: {
      type: 'integer',
      description: 'Estimated activity/meal/local cost in INR for all travellers combined (do NOT include hotel nightly rent here)',
    },
    notes: { type: 'string', description: 'Practical pacing or local tip' },
  },
  required: ['timeWindow', 'activity', 'attraction', 'estimatedCostINR', 'notes'],
}

export const ITINERARY_JSON_SCHEMA = {
  type: 'object',
  properties: {
    tripTitle: { type: 'string' },
    overview: { type: 'string' },
    disclaimer: {
      type: 'string',
      description:
        'Clear note that all prices, timings, and suggestions are AI estimates rather than verified live quotes.',
    },
    durationDays: { type: 'integer' },
    nights: { type: 'integer' },
    estimatedTotalINR: { type: 'integer' },
    budgetConflictNote: {
      type: 'string',
      description:
        'If target budget is tight or exceeded for the chosen preferences, explain why clearly; otherwise empty string.',
    },
    highlights: {
      type: 'array',
      items: { type: 'string' },
    },
    budgetBreakdown: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          category: { type: 'string' },
          estimatedINR: { type: 'integer' },
          notes: { type: 'string' },
        },
        required: ['category', 'estimatedINR', 'notes'],
      },
    },
    affordableAlternatives: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          category: { type: 'string' },
          suggestion: { type: 'string' },
          estimatedSavingsINR: { type: 'integer' },
        },
        required: ['category', 'suggestion', 'estimatedSavingsINR'],
      },
    },
    accommodationSuggestions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          name: { type: 'string' },
          style: { type: 'string' },
          area: { type: 'string' },
          estimatedPerNightINR: { type: 'integer' },
          isPreferred: { type: 'boolean' },
          reason: { type: 'string' },
        },
        required: [
          'name',
          'style',
          'area',
          'estimatedPerNightINR',
          'isPreferred',
          'reason',
        ],
      },
    },
    transportationSuggestions: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          mode: { type: 'string' },
          routeOrTip: { type: 'string' },
          estimatedCostINR: { type: 'integer' },
          isPreferred: { type: 'boolean' },
        },
        required: ['mode', 'routeOrTip', 'estimatedCostINR', 'isPreferred'],
      },
    },
    localFoodRecommendations: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          dishOrSpot: { type: 'string' },
          mealType: { type: 'string' },
          estimatedCostINR: { type: 'integer' },
          notes: { type: 'string' },
        },
        required: ['dishOrSpot', 'mealType', 'estimatedCostINR', 'notes'],
      },
    },
    practicalTips: {
      type: 'array',
      items: { type: 'string' },
    },
    culturalAndSafetyNotes: {
      type: 'array',
      items: { type: 'string' },
    },
    days: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          dayNumber: { type: 'integer' },
          date: { type: 'string' },
          theme: { type: 'string' },
          estimatedDailyExpenseINR: { type: 'integer' },
          morning: TIME_SLOT_SCHEMA,
          afternoon: TIME_SLOT_SCHEMA,
          evening: TIME_SLOT_SCHEMA,
        },
        required: [
          'dayNumber',
          'date',
          'theme',
          'estimatedDailyExpenseINR',
          'morning',
          'afternoon',
          'evening',
        ],
      },
    },
  },
  required: [
    'tripTitle',
    'overview',
    'disclaimer',
    'durationDays',
    'nights',
    'estimatedTotalINR',
    'budgetConflictNote',
    'highlights',
    'budgetBreakdown',
    'affordableAlternatives',
    'accommodationSuggestions',
    'transportationSuggestions',
    'localFoodRecommendations',
    'practicalTips',
    'culturalAndSafetyNotes',
    'days',
  ],
}

function asNonEmptyString(value, fallback = '') {
  return typeof value === 'string' && value.trim() ? value.trim() : fallback
}

function asNonNegativeInt(value, fallback = 0) {
  const num = Number(value)
  return Number.isFinite(num) && num >= 0 ? Math.round(num) : fallback
}

function addDaysISO(isoDate, daysToAdd) {
  const [y, m, d] = isoDate.split('-').map(Number)
  const dt = new Date(y, m - 1, d)
  dt.setDate(dt.getDate() + daysToAdd)
  return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`
}

function validateTimeSlot(slot, label) {
  if (!slot || typeof slot !== 'object') {
    throw new AppError(
      502,
      'INVALID_AI_RESPONSE',
      `Missing ${label} plan in generated itinerary.`,
    )
  }
  const activity = asNonEmptyString(slot.activity)
  if (!activity) {
    throw new AppError(
      502,
      'INVALID_AI_RESPONSE',
      `Missing activity title in ${label} plan.`,
    )
  }
  return {
    timeWindow: asNonEmptyString(slot.timeWindow, label),
    activity,
    attraction: asNonEmptyString(slot.attraction, 'Local highlight'),
    estimatedCostINR: asNonNegativeInt(slot.estimatedCostINR, 0),
    notes: asNonEmptyString(slot.notes, 'AI-estimated pacing.'),
  }
}

/**
 * Validates and normalizes parsed JSON returned by Gemini.
 * Enforces deterministic calendar dates, nights, and consistent budget totals.
 */
export function validateAndNormalizeItinerary(raw, request) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new AppError(
      502,
      'INVALID_AI_RESPONSE',
      'AI returned an unexpected itinerary structure.',
    )
  }

  const tripTitle = asNonEmptyString(raw.tripTitle)
  const overview = asNonEmptyString(raw.overview)
  if (!tripTitle || !overview) {
    throw new AppError(
      502,
      'INVALID_AI_RESPONSE',
      'AI itinerary missed required overview details.',
    )
  }

  if (!Array.isArray(raw.days) || raw.days.length === 0) {
    throw new AppError(
      502,
      'INVALID_AI_RESPONSE',
      'AI itinerary did not include any daily plans.',
    )
  }

  const nights =
    typeof request.nights === 'number'
      ? request.nights
      : Math.max(0, (request.durationDays || raw.days.length) - 1)
  const durationDays = request.durationDays || raw.days.length

  const days = raw.days.map((day, idx) => {
    const morning = validateTimeSlot(day?.morning, `Day ${idx + 1} morning`)
    const afternoon = validateTimeSlot(day?.afternoon, `Day ${idx + 1} afternoon`)
    const evening = validateTimeSlot(day?.evening, `Day ${idx + 1} evening`)
    const slotSum =
      morning.estimatedCostINR +
      afternoon.estimatedCostINR +
      evening.estimatedCostINR

    return {
      dayNumber: idx + 1,
      date: addDaysISO(request.startDate, idx),
      theme: asNonEmptyString(day?.theme, `Day ${idx + 1} Exploration`),
      estimatedDailyExpenseINR:
        slotSum > 0
          ? slotSum
          : asNonNegativeInt(day?.estimatedDailyExpenseINR, 0),
      morning,
      afternoon,
      evening,
    }
  })

  const budgetBreakdown = Array.isArray(raw.budgetBreakdown)
    ? raw.budgetBreakdown
        .filter((item) => item && typeof item === 'object')
        .map((item) => ({
          category: asNonEmptyString(item.category, 'Miscellaneous'),
          estimatedINR: asNonNegativeInt(item.estimatedINR, 0),
          notes: asNonEmptyString(item.notes, 'Estimated allocation'),
        }))
    : []

  const breakdownSum = budgetBreakdown.reduce(
    (sum, item) => sum + item.estimatedINR,
    0,
  )
  const daysSum = days.reduce((sum, d) => sum + d.estimatedDailyExpenseINR, 0)
  const estimatedTotalINR = breakdownSum > 0 ? breakdownSum : daysSum

  const budgetDifferenceINR = estimatedTotalINR - request.budgetINR
  const budgetDifferencePct =
    request.budgetINR > 0
      ? Math.round((Math.abs(budgetDifferenceINR) / request.budgetINR) * 100)
      : 0

  // Deterministic status — never claim within_budget if total > requested
  const budgetStatus =
    estimatedTotalINR <= request.budgetINR ? 'within_budget' : 'over_budget'

  const accommodationSuggestions = Array.isArray(raw.accommodationSuggestions)
    ? raw.accommodationSuggestions
        .filter((item) => item && typeof item === 'object')
        .map((item, idx) => {
          const estimatedPerNightINR = asNonNegativeInt(
            item.estimatedPerNightINR,
            0,
          )
          return {
            name: asNonEmptyString(item.name, 'Recommended Stay'),
            style: asNonEmptyString(item.style, request.accommodation),
            area: asNonEmptyString(item.area, request.destination),
            estimatedPerNightINR,
            nights,
            estimatedStayTotalINR: estimatedPerNightINR * nights,
            isPreferred:
              typeof item.isPreferred === 'boolean' ? item.isPreferred : idx === 0,
            reason: asNonEmptyString(item.reason, 'Matches destination & budget'),
          }
        })
    : []

  const transportationSuggestions = Array.isArray(raw.transportationSuggestions)
    ? raw.transportationSuggestions
        .filter((item) => item && typeof item === 'object')
        .map((item, idx) => ({
          mode: asNonEmptyString(item.mode, request.transport),
          routeOrTip: asNonEmptyString(item.routeOrTip, 'Local transit option'),
          estimatedCostINR: asNonNegativeInt(item.estimatedCostINR, 0),
          isPreferred:
            typeof item.isPreferred === 'boolean' ? item.isPreferred : idx === 0,
        }))
    : []

  const localFoodRecommendations = Array.isArray(raw.localFoodRecommendations)
    ? raw.localFoodRecommendations
        .filter((item) => item && typeof item === 'object')
        .map((item) => ({
          dishOrSpot: asNonEmptyString(item.dishOrSpot, 'Local Specialty'),
          mealType: asNonEmptyString(item.mealType, 'Lunch / Dinner'),
          estimatedCostINR: asNonNegativeInt(item.estimatedCostINR, 0),
          notes: asNonEmptyString(item.notes, 'Regional recommendation'),
        }))
    : []

  const affordableAlternatives = Array.isArray(raw.affordableAlternatives)
    ? raw.affordableAlternatives
        .filter((item) => item && typeof item === 'object')
        .map((item) => ({
          category: asNonEmptyString(item.category, 'Savings Tip'),
          suggestion: asNonEmptyString(item.suggestion, ''),
          estimatedSavingsINR: asNonNegativeInt(item.estimatedSavingsINR, 0),
        }))
        .filter((item) => item.suggestion)
    : []

  const highlights = Array.isArray(raw.highlights)
    ? raw.highlights
        .filter((h) => typeof h === 'string' && h.trim())
        .map((h) => h.trim())
    : []

  const practicalTips = Array.isArray(raw.practicalTips)
    ? raw.practicalTips
        .filter((tip) => typeof tip === 'string' && tip.trim())
        .map((tip) => tip.trim())
    : []

  const culturalAndSafetyNotes = Array.isArray(raw.culturalAndSafetyNotes)
    ? raw.culturalAndSafetyNotes
        .filter((note) => typeof note === 'string' && note.trim())
        .map((note) => note.trim())
    : []

  return {
    tripTitle,
    overview,
    disclaimer:
      asNonEmptyString(raw.disclaimer) ||
      'All INR costs, schedules, and venue suggestions are AI-generated estimates rather than verified live quotes.',
    durationDays,
    nights,
    estimatedTotalINR,
    budgetStatus,
    budgetDifferenceINR,
    budgetDifferencePct,
    budgetConflictNote: asNonEmptyString(raw.budgetConflictNote, ''),
    highlights,
    budgetBreakdown,
    affordableAlternatives,
    accommodationSuggestions,
    transportationSuggestions,
    localFoodRecommendations,
    practicalTips,
    culturalAndSafetyNotes,
    days,
  }
}
