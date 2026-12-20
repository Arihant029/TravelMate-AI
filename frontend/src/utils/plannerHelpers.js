/**
 * Reusable planner utilities for date validation, destination formatting,
 * prompt parsing/synchronization, and service-ready API payload construction.
 */

const LOWERCASE_CONNECTORS = new Set([
  'and',
  'of',
  'the',
  'in',
  'on',
  'at',
  'to',
  'de',
  'la',
  'le',
  'du',
  'del',
  'al',
])

const PRESERVED_ACRONYMS = new Set([
  'UAE',
  'USA',
  'UK',
  'BLR',
  'DEL',
  'BOM',
  'IXC',
  'CCU',
  'NYC',
  'GOI',
  'SXR',
])

export function formatINR(amount) {
  return `₹${Number(amount || 0).toLocaleString('en-IN')}`
}

/**
 * Formats destination or city names with clean title capitalization while
 * preserving comma-separated regions and known acronyms (e.g. "new delhi" -> "New Delhi").
 */
export function formatDestinationName(raw) {
  const trimmed = String(raw || '').trim().replace(/\s+/g, ' ')
  if (!trimmed) return ''

  return trimmed
    .split(',')
    .map((segment) => {
      const words = segment.trim().split(' ').filter(Boolean)
      return words
        .map((word, idx) => {
          const upper = word.replace(/[()]/g, '').toUpperCase()
          if (PRESERVED_ACRONYMS.has(upper)) {
            return word.toUpperCase()
          }
          if (word.startsWith('(') && word.endsWith(')')) {
            return `(${word.slice(1, -1).toUpperCase()})`
          }
          const lower = word.toLowerCase()
          if (idx > 0 && LOWERCASE_CONNECTORS.has(lower)) {
            return lower
          }
          return lower.charAt(0).toUpperCase() + lower.slice(1)
        })
        .join(' ')
    })
    .filter(Boolean)
    .join(', ')
}

/**
 * Returns today's local calendar date as YYYY-MM-DD (avoids UTC timezone drift).
 */
export function getTodayISO() {
  const now = new Date()
  const y = now.getFullYear()
  const m = String(now.getMonth() + 1).padStart(2, '0')
  const d = String(now.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

/**
 * Adds a whole number of days to a YYYY-MM-DD string and returns YYYY-MM-DD.
 */
export function addDaysISO(isoDate, daysToAdd) {
  if (!isoDate) return getTodayISO()
  const [y, m, d] = isoDate.split('-').map(Number)
  const date = new Date(y, m - 1, d)
  date.setDate(date.getDate() + Number(daysToAdd || 0))
  const ny = date.getFullYear()
  const nm = String(date.getMonth() + 1).padStart(2, '0')
  const nd = String(date.getDate()).padStart(2, '0')
  return `${ny}-${nm}-${nd}`
}

/**
 * Calculates accommodation nights between two YYYY-MM-DD dates (minimum 0).
 * Example: Dec 18 to Dec 21 => 3 nights.
 */
export function calculateTripNights(startDate, endDate) {
  if (!startDate || !endDate) return 0
  const [sy, sm, sd] = startDate.split('-').map(Number)
  const [ey, em, ed] = endDate.split('-').map(Number)
  const startMs = new Date(sy, sm - 1, sd).getTime()
  const endMs = new Date(ey, em - 1, ed).getTime()
  const diff = Math.round((endMs - startMs) / 86400000)
  return diff >= 0 ? diff : 0
}

/**
 * Calculates inclusive calendar days between two YYYY-MM-DD dates (minimum 1).
 * Example: Dec 18 to Dec 21 => 4 calendar days (3 nights).
 */
export function calculateTripDays(startDate, endDate) {
  if (!startDate || !endDate) return 1
  return calculateTripNights(startDate, endDate) + 1
}

/**
 * Computes return date given startDate and inclusive calendar days.
 */
export function computeEndDateForDuration(startDate, durationDays) {
  const days = Math.max(1, Number(durationDays || 1))
  return addDaysISO(startDate, days - 1)
}

/**
 * Formats a YYYY-MM-DD range into a compact readable string (e.g. "11 Dec – 14 Dec 2026").
 */
export function formatDateRangeLabel(startDate, endDate) {
  if (!startDate || !endDate) return 'Select dates'
  const fmt = (iso) => {
    const [y, m, d] = iso.split('-').map(Number)
    return new Date(y, m - 1, d).toLocaleDateString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    })
  }
  return `${fmt(startDate)} – ${fmt(endDate)}`
}

/**
 * Parses departure, destination, trip days, budget cap, and traveller count
 * from a natural-language travel prompt.
 */
export function parseTravelPrompt(promptText) {
  const text = String(promptText || '').trim()
  if (!text) return {}

  const result = {}

  const daysMatch = text.match(/(\d+)\s*-?\s*days?\b/i)
  if (daysMatch) {
    const parsedDays = Number(daysMatch[1])
    if (parsedDays >= 1 && parsedDays <= 30) {
      result.days = parsedDays
    }
  }

  const budgetMatch =
    text.match(/₹\s*([\d,]+)/i) || text.match(/\b([\d,]{4,7})\s*(?:inr|rs\.?)\b/i)
  if (budgetMatch) {
    const rawBudget = Number(budgetMatch[1].replace(/,/g, ''))
    if (!Number.isNaN(rawBudget) && rawBudget >= 1000) {
      result.budget = Math.min(
        150000,
        Math.max(5000, Math.round(rawBudget / 1000) * 1000),
      )
    }
  }

  const travellersMatch = text.match(
    /(\d+)\s*(?:adults?|travellers?|travelers?|people|persons?)\b/i,
  )
  if (travellersMatch) {
    const count = Number(travellersMatch[1])
    if (count >= 1 && count <= 12) {
      result.travellers = count
    }
  }

  const fromToMatch = text.match(
    /\bfrom\s+([A-Za-z][A-Za-z\s,()-]{1,35}?)\s+to\s+([A-Za-z][A-Za-z\s,&-]{1,42}?)(?=\s+(?:under|within|below|for|on|in|with|featuring|by|around|budget|₹|\d)|[.,!?]|$)/i,
  )

  if (fromToMatch) {
    result.departure = formatDestinationName(
      fromToMatch[1].trim().replace(/[,\s]+$/, ''),
    )
    result.destination = formatDestinationName(
      fromToMatch[2].trim().replace(/[,\s]+$/, ''),
    )
  } else {
    const destMatch = text.match(
      /\b(?:to|in|across|through|visiting)\s+([A-Za-z][A-Za-z\s,&-]{1,42}?)(?=\s+(?:under|within|below|for|from|on|in|with|featuring|by|around|budget|₹|\d)|[.,!?]|$)/i,
    )
    if (destMatch) {
      result.destination = formatDestinationName(
        destMatch[1].trim().replace(/[,\s]+$/, ''),
      )
    }
  }

  return result
}

/**
 * Generates a synchronized natural-language prompt from structured planner parameters.
 */
export function buildPromptFromParams({
  destination,
  departure,
  startDate,
  endDate,
  travellers,
  budget,
  accommodation,
  transport,
}) {
  const days = calculateTripDays(startDate, endDate)
  const destLabel = formatDestinationName(destination) || 'my destination'
  const depClean = formatDestinationName(departure)
  const depLabel = depClean ? ` from ${depClean}` : ''
  const travellerLabel = travellers === 1 ? '1 adult' : `${travellers} adults`
  return `Plan a ${days}-day trip to ${destLabel}${depLabel} for ${travellerLabel} under ${formatINR(budget)} (${accommodation}, ${transport})`
}

/**
 * Formats the planner state into a clean payload ready for Gemini AI & travel APIs.
 */
export function buildPlannerRequestPayload(prompt, form, profileContext = null) {
  const payload = {
    prompt: prompt.trim(),
    departure: formatDestinationName(form.departure),
    destination: formatDestinationName(form.destination),
    startDate: form.startDate,
    endDate: form.endDate,
    durationDays: calculateTripDays(form.startDate, form.endDate),
    nights: calculateTripNights(form.startDate, form.endDate),
    travellers: form.travellers,
    budgetINR: form.budget,
    interests: form.interests,
    accommodation: form.accommodation,
    transport: form.transport,
  }

  if (profileContext?.travelStyle) {
    payload.travelStyle = String(profileContext.travelStyle).trim()
  }
  if (profileContext?.travelPace) {
    payload.travelPace = String(profileContext.travelPace).trim()
  }

  if (
    form.originalTargetBudget &&
    Number(form.originalTargetBudget) > 0 &&
    Number(form.originalTargetBudget) !== Number(form.budget)
  ) {
    payload.originalTargetBudgetINR = Math.round(Number(form.originalTargetBudget))
  }

  if (form.selectedTransportOption?.id) {
    payload.selectedTransport = {
      mode: form.selectedTransportOption.modeValue || form.transport,
      classOrType: form.selectedTransportOption.title || '',
      tier: form.selectedTransportOption.tier || '',
      pricingBasis: form.selectedTransportOption.pricingBasis || '',
    }
  }

  const attractions = form.selectedExploreChoices?.attractions
  if (Array.isArray(attractions) && attractions.length > 0) {
    payload.selectedAttractions = attractions.slice(0, 10)
  }

  const foodPrefs = form.selectedExploreChoices?.foodPreferences
  if (Array.isArray(foodPrefs) && foodPrefs.length > 0) {
    payload.selectedFoodPreferences = foodPrefs.slice(0, 6)
  }

  if (form.plannerBudgetEstimate) {
    payload.plannerBudgetEstimate = form.plannerBudgetEstimate
  }

  return payload
}

/**
 * Normalizes activity time windows (e.g. "9:00-12:00", "14:00 to 17:30",
 * "Day 1 morning") into consistent readable strings such as "09:00 – 12:00".
 */
export function formatActivityTimeWindow(timeWindow, fallbackLabel = '') {
  const raw = String(timeWindow || '').trim().replace(/\s+/g, ' ')
  if (!raw) return fallbackLabel

  const rangeMatch =
    /^(\d{1,2}:\d{2}(?:\s*[APap][Mm])?)\s*(?:-|–|—|to)\s*(\d{1,2}:\d{2}(?:\s*[APap][Mm])?)$/i.exec(
      raw,
    )
  if (rangeMatch) {
    const padTime = (t) => (/^\d:\d{2}/.test(t) ? `0${t}` : t).toUpperCase()
    return `${padTime(rangeMatch[1])} – ${padTime(rangeMatch[2])}`
  }

  if (/^day\s+\d+\s+(morning|afternoon|evening)$/i.test(raw)) {
    return fallbackLabel || raw.replace(/^day\s+\d+\s+/i, '')
  }

  return raw
}
