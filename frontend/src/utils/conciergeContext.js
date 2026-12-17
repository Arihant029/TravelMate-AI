import {
  computeBudgetIntelligence,
  normalizeExpenseCategory,
} from './budgetIntelligence.js'
import { formatINR } from './plannerHelpers.js'
import { matchTravelDateForecasts } from '../services/weatherService.js'

/**
 * Formats available Open-Meteo weather and forecast-range limitations
 * into a concise, non-fabricated summary string.
 */
export function buildConciergeWeatherSummary(intel, startDate, endDate) {
  if (intel?.status !== 'ready' || !intel?.weather?.current) return ''

  const { current } = intel.weather
  const parts = []
  if (current.temperature !== null && current.temperature !== undefined) {
    parts.push(`${current.temperature}°C`)
  }
  if (current.condition) {
    parts.push(current.condition)
  }

  const base = parts.length > 0 ? `Current weather (Open-Meteo): ${parts.join(', ')}` : ''
  const forecastMatch = matchTravelDateForecasts(intel.weather, startDate, endDate)

  if (
    (forecastMatch.coverage === 'full' || forecastMatch.coverage === 'partial') &&
    forecastMatch.matchedDays.length > 0
  ) {
    const mins = forecastMatch.matchedDays
      .map((d) => d.tempMin)
      .filter((v) => typeof v === 'number')
    const maxs = forecastMatch.matchedDays
      .map((d) => d.tempMax)
      .filter((v) => typeof v === 'number')
    const rains = forecastMatch.matchedDays
      .map((d) => d.precipitationProb)
      .filter((v) => typeof v === 'number')
    const tempRange =
      mins.length && maxs.length
        ? `${Math.min(...mins)}°–${Math.max(...maxs)}°C`
        : ''
    const maxRain = rains.length ? `max rain ${Math.max(...rains)}%` : ''
    const forecastDetails = [tempRange, maxRain].filter(Boolean).join(', ')
    return [
      base,
      `Trip forecast (${forecastMatch.matchedDays.length}d): ${forecastDetails}`,
    ]
      .filter(Boolean)
      .join(' · ')
  }

  if (forecastMatch.coverage === 'out_of_range') {
    return [
      base,
      'Trip dates are beyond the Open-Meteo 16-day forecast window',
    ]
      .filter(Boolean)
      .join(' · ')
  }

  return base
}

/**
 * Builds an allowlisted, PII-free concierge context payload from the active
 * itinerary session, saved profile preferences, actual expenses, and weather.
 */
export function buildConciergePayloadContext({
  session = null,
  profile = null,
  actualExpenses = [],
  intel = null,
} = {}) {
  const form = session?.form || null
  const result = session?.generatedResult || null
  const itinerary = result?.itinerary || null
  const requestMeta = result?.request || null

  let itineraryContext = null
  if (itinerary && form) {
    const startDate = requestMeta?.startDate || form.startDate || ''
    const endDate = requestMeta?.endDate || form.endDate || ''
    const weatherNote = buildConciergeWeatherSummary(intel, startDate, endDate)

    const rawHighlights = Array.isArray(itinerary.highlights)
      ? itinerary.highlights.slice(0, weatherNote ? 4 : 5)
      : []
    const highlights = weatherNote ? [...rawHighlights, weatherNote] : rawHighlights

    const days = Array.isArray(itinerary.days)
      ? itinerary.days.slice(0, 10).map((d) => ({
          dayNumber: d.dayNumber,
          theme: d.theme,
          morning: d.morning?.attraction ? { attraction: d.morning.attraction } : undefined,
          afternoon: d.afternoon?.attraction
            ? { attraction: d.afternoon.attraction }
            : undefined,
          evening: d.evening?.attraction ? { attraction: d.evening.attraction } : undefined,
        }))
      : []

    itineraryContext = {
      tripTitle: itinerary.tripTitle || '',
      destination: requestMeta?.destination || form.destination || '',
      departure: requestMeta?.departure || form.departure || '',
      startDate,
      endDate,
      durationDays: Number(itinerary.durationDays || 0) || undefined,
      nights: Number(itinerary.nights ?? 0),
      travellers: Number(requestMeta?.travellers || form.travellers || 1),
      highlights,
      days,
    }
  }

  const interests =
    Array.isArray(form?.interests) && form.interests.length > 0
      ? form.interests
      : Array.isArray(profile?.interests)
        ? profile.interests
        : []

  const accommodation =
    form?.accommodation && form.accommodation !== 'AI Recommended'
      ? form.accommodation
      : profile?.preferred_accommodation || form?.accommodation || ''

  const transport =
    form?.transport && form.transport !== 'AI Recommended'
      ? form.transport
      : profile?.preferred_transport || form?.transport || ''

  const travelStyle =
    session?.profileContext?.travelStyle || profile?.travel_style || ''
  const travelPace =
    session?.profileContext?.travelPace || profile?.travel_pace || ''

  const preferences = {}
  if (interests.length > 0) preferences.interests = interests.slice(0, 8)
  if (accommodation) preferences.accommodation = accommodation
  if (transport) preferences.transport = transport
  if (travelStyle) preferences.travelStyle = travelStyle
  if (travelPace) preferences.travelPace = travelPace

  let budgetSummary = null
  if (itinerary && form) {
    const targetBudget = Math.max(
      0,
      Number(requestMeta?.budgetINR || form.budget || 0),
    )
    const breakdown = Array.isArray(itinerary.budgetBreakdown)
      ? itinerary.budgetBreakdown
      : []
    const estimatedTotalINR = Math.max(
      0,
      Number(itinerary.estimatedTotalINR || 0),
    )
    const intelligence = computeBudgetIntelligence({
      targetBudget,
      breakdown,
      actualExpenses,
    })

    budgetSummary = {
      targetBudgetINR: targetBudget,
      estimatedTotalINR,
      actualSpentINR: intelligence.totalActualINR,
      remainingINR: intelligence.overallRemainingINR,
      estimatedRemainingINR: Math.max(0, targetBudget - estimatedTotalINR),
      overallOverspendINR: intelligence.overallOverspendINR,
      categories: intelligence.categories.map((cat) => ({
        key: cat.key,
        label: cat.label,
        estimatedINR: cat.estimatedINR,
        actualINR: cat.actualINR,
        remainingINR: cat.remainingINR,
        overspendINR: cat.overspendINR,
        status: cat.alert.label,
      })),
      status:
        actualExpenses.length > 0
          ? intelligence.overallAlert.label
          : estimatedTotalINR <= targetBudget
            ? 'Within estimated budget'
            : 'Over estimated budget',
    }
  }

  return {
    itineraryContext,
    preferences: Object.keys(preferences).length > 0 ? preferences : null,
    budgetSummary,
  }
}

const VALID_SLOTS = ['morning', 'afternoon', 'evening']

export function buildActiveTripKey(session) {
  if (!session?.generatedResult?.itinerary || !session?.form) return ''
  if (session.savedTripId) return `saved:${session.savedTripId}`
  if (session.generatedSignature) return `sig:${session.generatedSignature}`
  const { destination = '', startDate = '', endDate = '' } = session.form
  return `trip:${destination}|${startDate}|${endDate}`
}

/**
 * Verifies a concierge itinerary proposal belongs to the current account and
 * matches the currently active itinerary day, slot, and original activity.
 */
export function validateProposalForActiveTrip(
  proposal,
  { session = null, accountKey = '', expectedAccountKey = '' } = {},
) {
  if (!proposal || typeof proposal !== 'object') return null
  if (
    expectedAccountKey &&
    accountKey &&
    expectedAccountKey !== accountKey
  ) {
    return null
  }
  if (proposal.status === 'rejected') return null

  const activeTripKey = buildActiveTripKey(session)
  if (!activeTripKey) return null
  if (proposal.tripKey && proposal.tripKey !== activeTripKey) return null

  if (proposal.type !== 'replace_activity') return null
  const slot = String(proposal.slot || '').toLowerCase()
  if (!VALID_SLOTS.includes(slot)) return null

  const days = session?.generatedResult?.itinerary?.days
  if (!Array.isArray(days)) return null
  const targetDay = days.find(
    (d) => Number(d?.dayNumber) === Number(proposal.dayNumber),
  )
  const slotAttraction = String(targetDay?.[slot]?.attraction || '').trim()
  if (!slotAttraction) return null

  const orig = String(proposal.originalActivity || '').trim().toLowerCase()
  if (!orig || orig !== slotAttraction.toLowerCase()) return null

  if (!proposal.replacement?.attraction || !proposal.reason) return null

  return proposal
}

/**
 * Deterministically computes proposal cost impact from the active itinerary's
 * original slot cost and the replacement's explicit estimatedCostINR.
 * Missing/null replacement cost preserves the existing slot cost (never 0).
 */
export function computeProposalCostImpact(proposal, session) {
  const days = session?.generatedResult?.itinerary?.days
  if (!Array.isArray(days) || !proposal) {
    return {
      oldCost: 0,
      newCost: 0,
      deltaINR: 0,
      costKnown: false,
      direction: 'unknown',
      label: 'Cost estimate unchanged (unknown)',
    }
  }

  const slot = String(proposal.slot || '').toLowerCase()
  const targetDay = days.find(
    (d) => Number(d?.dayNumber) === Number(proposal.dayNumber),
  )
  const oldCost = Math.max(0, Number(targetDay?.[slot]?.estimatedCostINR) || 0)
  const rawReplacementCost = proposal.replacement?.estimatedCostINR

  if (
    rawReplacementCost !== null &&
    rawReplacementCost !== undefined &&
    rawReplacementCost !== '' &&
    Number.isFinite(Number(rawReplacementCost)) &&
    Number(rawReplacementCost) >= 0
  ) {
    const newCost = Math.round(Number(rawReplacementCost))
    const deltaINR = newCost - oldCost
    const direction =
      deltaINR < 0 ? 'save' : deltaINR > 0 ? 'increase' : 'neutral'
    const label =
      deltaINR < 0
        ? `Est. saves ${formatINR(Math.abs(deltaINR))}`
        : deltaINR > 0
          ? `Est. +${formatINR(deltaINR)}`
          : 'No est. cost change'
    return { oldCost, newCost, deltaINR, costKnown: true, direction, label }
  }

  return {
    oldCost,
    newCost: oldCost,
    deltaINR: 0,
    costKnown: false,
    direction: 'unknown',
    label: 'Cost estimate unchanged (unknown)',
  }
}

/**
 * Finds other itinerary slots that already contain the proposed replacement attraction.
 */
export function findDuplicateAttractionSlots(proposal, session) {
  const days = session?.generatedResult?.itinerary?.days
  const targetAttraction = String(proposal?.replacement?.attraction || '')
    .trim()
    .toLowerCase()
  if (!Array.isArray(days) || !targetAttraction) return []

  const targetDayNum = Number(proposal?.dayNumber)
  const targetSlot = String(proposal?.slot || '').toLowerCase()
  const matches = []

  for (const day of days) {
    const dayNum = Number(day?.dayNumber)
    for (const s of VALID_SLOTS) {
      if (dayNum === targetDayNum && s === targetSlot) continue
      const existing = String(day?.[s]?.attraction || '').trim()
      if (existing && existing.toLowerCase() === targetAttraction) {
        matches.push({ dayNumber: dayNum, slot: s, attraction: existing })
      }
    }
  }

  return matches
}

/**
 * Deterministically applies a validated `replace_activity` proposal to an
 * active itinerary session.
 * Unknown replacement costs preserve the existing slot estimate rather than 0.
 */
export function applyItineraryProposal({
  session = null,
  proposal = null,
  accountKey = '',
  expectedAccountKey = '',
  appliedProposalIds = null,
  allowSavedTrip = false,
  confirmDuplicateAttraction = false,
} = {}) {
  if (!proposal || typeof proposal !== 'object') {
    return { applied: false, reason: 'INVALID_PROPOSAL', updatedSession: session }
  }

  if (
    proposal.status === 'applied' ||
    (appliedProposalIds && appliedProposalIds.has(proposal.proposalId))
  ) {
    return { applied: false, reason: 'DUPLICATE_PROPOSAL', updatedSession: session }
  }

  if (session?.savedTripId && !allowSavedTrip) {
    return {
      applied: false,
      reason: 'SAVED_TRIP_PERSISTENCE_DEFERRED',
      updatedSession: session,
    }
  }

  const valid = validateProposalForActiveTrip(proposal, {
    session,
    accountKey,
    expectedAccountKey,
  })
  if (!valid) {
    return {
      applied: false,
      reason: 'INVALID_OR_STALE_PROPOSAL',
      updatedSession: session,
    }
  }

  const duplicates = findDuplicateAttractionSlots(proposal, session)
  if (duplicates.length > 0 && !confirmDuplicateAttraction) {
    return {
      applied: false,
      reason: 'DUPLICATE_ATTRACTION_CONFIRMATION_REQUIRED',
      duplicates,
      updatedSession: session,
    }
  }

  const itinerary = session.generatedResult.itinerary
  const slot = String(proposal.slot).toLowerCase()
  const targetDayNum = Number(proposal.dayNumber)

  const impact = computeProposalCostImpact(proposal, session)
  const costDelta = impact.deltaINR

  const updatedDays = itinerary.days.map((day) => {
    if (Number(day?.dayNumber) !== targetDayNum) return day

    const oldSlot = day[slot] || {}
    const updatedSlot = {
      ...oldSlot,
      activity:
        proposal.replacement.activity ||
        proposal.replacement.attraction ||
        oldSlot.activity ||
        '',
      attraction: proposal.replacement.attraction,
      timeWindow: proposal.replacement.timeWindow || oldSlot.timeWindow || '',
      notes: proposal.replacement.notes || oldSlot.notes || '',
      estimatedCostINR: impact.newCost,
    }

    return {
      ...day,
      [slot]: updatedSlot,
      estimatedDailyExpenseINR: Math.max(
        0,
        (Number(day.estimatedDailyExpenseINR) || 0) + costDelta,
      ),
    }
  })
  const existingBreakdown = Array.isArray(itinerary.budgetBreakdown)
    ? itinerary.budgetBreakdown
    : []

  let updatedBreakdown = existingBreakdown
  if (costDelta !== 0 && existingBreakdown.length > 0) {
    let targetIdx = existingBreakdown.findIndex(
      (item) => normalizeExpenseCategory(item?.category) === 'activities',
    )
    if (targetIdx === -1) {
      targetIdx = existingBreakdown.findIndex(
        (item) => normalizeExpenseCategory(item?.category) === 'miscellaneous',
      )
    }
    if (targetIdx === -1) targetIdx = 0

    updatedBreakdown = existingBreakdown.map((item, idx) =>
      idx === targetIdx
        ? {
            ...item,
            estimatedINR: Math.max(
              0,
              (Number(item.estimatedINR) || 0) + costDelta,
            ),
          }
        : item,
    )
  }

  const breakdownSum = updatedBreakdown.reduce(
    (sum, item) => sum + Math.max(0, Number(item?.estimatedINR) || 0),
    0,
  )
  const daysSum = updatedDays.reduce(
    (sum, d) => sum + Math.max(0, Number(d?.estimatedDailyExpenseINR) || 0),
    0,
  )
  const estimatedTotalINR = breakdownSum > 0 ? breakdownSum : daysSum

  const targetBudget = Math.max(
    0,
    Number(session.generatedResult?.request?.budgetINR || session.form?.budget || 0),
  )
  const budgetDifferenceINR = estimatedTotalINR - targetBudget
  const budgetDifferencePct =
    targetBudget > 0
      ? Math.round((Math.abs(budgetDifferenceINR) / targetBudget) * 100)
      : 0
  const budgetStatus =
    estimatedTotalINR <= targetBudget ? 'within_budget' : 'over_budget'

  const updatedHighlights = [...new Set(
    updatedDays.flatMap(day =>
      VALID_SLOTS.map(slot => day[slot]?.attraction?.trim()).filter(Boolean)
    )
  )].slice(0, 8)

  const updatedItinerary = {
    ...itinerary,
    days: updatedDays,
    highlights: updatedHighlights,
    budgetBreakdown: updatedBreakdown,
    estimatedTotalINR,
    budgetDifferenceINR,
    budgetDifferencePct,
    budgetStatus,
  }

  const updatedSession = {
    ...session,
    generatedResult: {
      ...session.generatedResult,
      itinerary: updatedItinerary,
    },
  }

  return {
    applied: true,
    reason: null,
    costUpdated: impact.costKnown,
    costDelta,
    updatedSession,
  }
}

