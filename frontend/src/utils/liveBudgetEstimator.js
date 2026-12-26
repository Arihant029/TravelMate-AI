import {
  buildExploreAttractionCards,
  buildFoodPreferenceCards,
} from './exploreFoodOptions.js'
import { buildStayFareCards } from './stayOptions.js'
import {
  buildTransportFareCards,
  getDefaultTransportTab,
} from './transportOptions.js'

function midpoint(min, max) {
  return Math.round(((Number(min) || 0) + (Number(max) || 0)) / 2)
}

function roundTo500(value) {
  return Math.max(500, Math.round(value / 500) * 500)
}

/**
 * Deterministically computes a live planner budget breakdown from selected
 * Transport, Stays, Attractions, and Food options (or AI Recommended midpoints).
 * Prevents double-counting when multiple food preferences are selected by
 * averaging their estimated group totals.
 */
export function computeLivePlannerBudget({
  form = {},
  routeDistanceKm = 550,
  destinationCountryCode = '',
  days = 3,
  nights = 2,
} = {}) {
  const safeDays = Math.max(1, Number(days) || 1)
  const safeNights = Math.max(0, Number(nights) || 0)
  const safeTravellers = Math.max(1, Math.min(12, Number(form.travellers) || 1))

  // 1. Transport estimate
  let transportMin = 0
  let transportMax = 0
  let transportLabel = form.transport || 'AI Recommended'
  let transportIsAi = false

  if (
    form.selectedTransportOption?.isLiveOffer &&
    Number.isFinite(Number(form.selectedTransportOption.totalPriceINR)) &&
    Number(form.selectedTransportOption.totalPriceINR) > 0
  ) {
    const liveTotal = Math.round(Number(form.selectedTransportOption.totalPriceINR))
    transportMin = liveTotal
    transportMax = liveTotal
    transportLabel = `${form.selectedTransportOption.transportLabel || 'Live Flight'} (Quoted)`
  } else if (form.selectedTransportOption?.id) {
    const tabCards = buildTransportFareCards({
      tabId:
        form.selectedTransportOption.tabId ||
        getDefaultTransportTab(form.transport),
      distanceKm: routeDistanceKm,
      travellers: safeTravellers,
      roundTrip: true,
    })
    const matched = tabCards.find(
      (c) => c.id === form.selectedTransportOption.id,
    )
    if (matched) {
      transportMin = matched.totalMin
      transportMax = matched.totalMax
      transportLabel = matched.transportLabel
    }
  }

  if (transportMax === 0) {
    transportIsAi = form.transport === 'AI Recommended' || !form.transport
    const fallbackTab =
      transportIsAi && routeDistanceKm > 1200
        ? 'Flight'
        : getDefaultTransportTab(form.transport)
    const tabCards = buildTransportFareCards({
      tabId: fallbackTab,
      distanceKm: routeDistanceKm,
      travellers: safeTravellers,
      roundTrip: true,
    })
    const valueCard = tabCards[1] || tabCards[0]
    transportMin = valueCard.totalMin
    transportMax = valueCard.totalMax
    if (transportIsAi) {
      transportLabel = `AI Recommended (~${valueCard.title})`
    }
  }
  const transportMid = midpoint(transportMin, transportMax)

  // 2. Stays estimate
  let staysMin = 0
  let staysMax = 0
  let staysLabel = form.accommodation || 'AI Recommended'
  const stayIsAi =
    !form.accommodation || form.accommodation === 'AI Recommended'

  if (
    form.selectedStayOption?.isLiveOffer &&
    Number.isFinite(Number(form.selectedStayOption.totalPriceINR)) &&
    Number(form.selectedStayOption.totalPriceINR) > 0
  ) {
    const liveStayTotal = Math.round(Number(form.selectedStayOption.totalPriceINR))
    staysMin = liveStayTotal
    staysMax = liveStayTotal
    staysLabel = `${form.selectedStayOption.name || form.accommodation || 'Live Hotel'} (Quoted)`
  } else {
    const stayCards = buildStayFareCards({
      destination: form.destination,
      countryCode: destinationCountryCode,
      nights: safeNights,
      travellers: safeTravellers,
    })
    const matchedStay = stayIsAi
      ? stayCards.find((c) => c.name === 'Budget Hotel') || stayCards[1] || stayCards[0]
      : stayCards.find((c) => c.name === form.accommodation) || stayCards[1]

    staysMin = matchedStay.totalMin
    staysMax = matchedStay.totalMax
    staysLabel = form.selectedStayOption?.isLiveOffer
      ? `${form.selectedStayOption.name || 'Live Hotel'} (Estimated)`
      : stayIsAi
        ? `AI Recommended (~${matchedStay.name})`
        : matchedStay.name
  }
  const staysMid = midpoint(staysMin, staysMax)

  // 3. Attractions estimate (multi-select sum, or modest AI Recommended sightseeing allowance)
  const attractionCards = buildExploreAttractionCards({
    destination: form.destination,
    countryCode: destinationCountryCode,
    travellers: safeTravellers,
  })
  const selectedAttractionNames =
    form.selectedExploreChoices?.attractions || []
  const matchedAttractions = attractionCards.filter(
    (c) =>
      selectedAttractionNames.includes(c.title) ||
      (Array.isArray(form.interests) && form.interests.includes(c.title)),
  )

  let attractionsMin = 0
  let attractionsMax = 0
  let attractionsIsAi = false
  let attractionsLabel = ''

  if (matchedAttractions.length > 0) {
    attractionsMin = matchedAttractions.reduce((sum, c) => sum + c.totalMin, 0)
    attractionsMax = matchedAttractions.reduce((sum, c) => sum + c.totalMax, 0)
    attractionsLabel = `${matchedAttractions.length} selected`
  } else {
    attractionsIsAi = true
    attractionsMin = 200 * safeDays * safeTravellers
    attractionsMax = 450 * safeDays * safeTravellers
    attractionsLabel = 'AI Recommended (sightseeing)'
  }
  const attractionsMid = midpoint(attractionsMin, attractionsMax)

  // 4. Food estimate (average across multiple selected food tiers to prevent double-counting)
  const foodCards = buildFoodPreferenceCards({
    destination: form.destination,
    countryCode: destinationCountryCode,
    days: safeDays,
    travellers: safeTravellers,
  })
  const selectedFoodNames = form.selectedExploreChoices?.foodPreferences || []
  const matchedFoods = foodCards.filter(
    (c) =>
      selectedFoodNames.includes(c.name) ||
      (Array.isArray(form.interests) && form.interests.includes(c.name)),
  )

  let foodMin = 0
  let foodMax = 0
  let foodIsAi = false
  let foodLabel = ''

  if (matchedFoods.length > 0) {
    foodMin = Math.round(
      matchedFoods.reduce((sum, c) => sum + c.totalMin, 0) / matchedFoods.length,
    )
    foodMax = Math.round(
      matchedFoods.reduce((sum, c) => sum + c.totalMax, 0) / matchedFoods.length,
    )
    foodLabel =
      matchedFoods.length === 1
        ? matchedFoods[0].name
        : `${matchedFoods.length} tiers blended (no double-count)`
  } else {
    foodIsAi = true
    const defaultFood = foodCards[1] || foodCards[0]
    foodMin = defaultFood.totalMin
    foodMax = defaultFood.totalMax
    foodLabel = `AI Recommended (~${defaultFood.name})`
  }
  const foodMid = midpoint(foodMin, foodMax)

  const estimatedTotalINR = roundTo500(
    transportMid + staysMid + attractionsMid + foodMid,
  )
  const estimatedMinINR = transportMin + staysMin + attractionsMin + foodMin
  const estimatedMaxINR = transportMax + staysMax + attractionsMax + foodMax

  const originalTarget = Math.max(
    5000,
    Number(form.originalTargetBudget || form.budget || 25000),
  )
  const targetDiffINR = estimatedTotalINR - originalTarget

  const sliderMax = Math.max(
    150000,
    Math.ceil(Math.max(estimatedTotalINR, originalTarget, Number(form.budget) || 0) / 10000) *
      10000,
  )

  return {
    categories: [
      {
        key: 'transport',
        title: 'Transport',
        detail: transportLabel,
        isAiRecommended: transportIsAi,
        minINR: transportMin,
        maxINR: transportMax,
        midINR: transportMid,
      },
      {
        key: 'stays',
        title: 'Stays',
        detail: staysLabel,
        isAiRecommended: stayIsAi,
        minINR: staysMin,
        maxINR: staysMax,
        midINR: staysMid,
      },
      {
        key: 'attractions',
        title: 'Attractions',
        detail: attractionsLabel,
        isAiRecommended: attractionsIsAi,
        minINR: attractionsMin,
        maxINR: attractionsMax,
        midINR: attractionsMid,
      },
      {
        key: 'food',
        title: 'Food & Dining',
        detail: foodLabel,
        isAiRecommended: foodIsAi,
        minINR: foodMin,
        maxINR: foodMax,
        midINR: foodMid,
      },
    ],
    estimatedMinINR,
    estimatedMaxINR,
    estimatedTotalINR,
    originalTargetINR: originalTarget,
    targetDiffINR,
    sliderMin: 5000,
    sliderMax: Math.min(1000000, sliderMax),
  }
}


