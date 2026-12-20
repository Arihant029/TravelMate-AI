import { TRAVEL_MEDIA } from '../data/travelMedia.js'
import { formatINR } from './plannerHelpers.js'

export const STAY_CARD_CATALOG = [
  {
    id: 'stay-hostel',
    name: 'Hostel',
    tier: 'Budget',
    subtitle: 'Social dorms & shared lounges',
    pricingBasis: 'per_bed',
    guestsPerUnit: 1,
    baseNightMin: 600,
    baseNightMax: 1100,
    image: TRAVEL_MEDIA.manali.src,
    imageAlt: 'Backpacker hostel style mountain stay',
  },
  {
    id: 'stay-budget',
    name: 'Budget Hotel',
    tier: 'Value',
    subtitle: 'Clean, practical private rooms',
    pricingBasis: 'per_room',
    guestsPerUnit: 2,
    baseNightMin: 1600,
    baseNightMax: 2700,
    image: TRAVEL_MEDIA.vietnam.src,
    imageAlt: 'Comfortable budget hotel room stay',
  },
  {
    id: 'stay-boutique',
    name: 'Boutique Hotel',
    tier: 'Boutique',
    subtitle: 'Curated design & local character',
    pricingBasis: 'per_room',
    guestsPerUnit: 2,
    baseNightMin: 3400,
    baseNightMax: 5600,
    image: TRAVEL_MEDIA.japan.src,
    imageAlt: 'Curated boutique hotel aesthetic',
  },
  {
    id: 'stay-premium',
    name: 'Premium Hotel',
    tier: 'Premium',
    subtitle: 'Full-service comfort & amenities',
    pricingBasis: 'per_room',
    guestsPerUnit: 2,
    baseNightMin: 6200,
    baseNightMax: 9800,
    image: TRAVEL_MEDIA.switzerland.src,
    imageAlt: 'Premium hotel stay experience',
  },
  {
    id: 'stay-resort',
    name: 'Resort',
    tier: 'Luxury',
    subtitle: 'Spacious grounds & leisure facilities',
    pricingBasis: 'per_room',
    guestsPerUnit: 2,
    baseNightMin: 9200,
    baseNightMax: 15500,
    image: TRAVEL_MEDIA.bali.src,
    imageAlt: 'Scenic resort retreat stay',
  },
]

const HIGH_COST_KEYWORDS = [
  'switzerland',
  'zurich',
  'geneva',
  'iceland',
  'reykjavik',
  'london',
  'paris',
  'singapore',
  'maldives',
  'japan',
  'tokyo',
  'kyoto',
  'dubai',
  'italy',
  'rome',
  'venice',
  'usa',
  'new york',
]

const MODERATE_HIGH_KEYWORDS = [
  'mumbai',
  'new delhi',
  'delhi',
  'bengaluru',
  'bangalore',
  'goa',
  'kashmir',
  'srinagar',
  'kerala',
  'ladakh',
]

export function getDestinationStayMultiplier(destination = '', countryCode = '') {
  const lower = String(destination || '').toLowerCase()
  const cc = String(countryCode || '').toUpperCase()

  if (
    ['CH', 'IS', 'GB', 'FR', 'SG', 'MV', 'JP', 'AE', 'IT', 'US'].includes(cc) ||
    HIGH_COST_KEYWORDS.some((kw) => lower.includes(kw))
  ) {
    return 2.1
  }

  if (MODERATE_HIGH_KEYWORDS.some((kw) => lower.includes(kw))) {
    return 1.25
  }

  if (lower.includes('thailand') || lower.includes('vietnam') || lower.includes('bali')) {
    return 1.3
  }

  return 1.0
}

function roundTo100(value) {
  return Math.max(300, Math.round(value / 100) * 100)
}

/**
 * Computes sorted (Hostel -> Resort) stay cards with destination-, night-,
 * and traveller-adjusted INR/night and total estimated stay costs.
 */
export function buildStayFareCards({
  destination = '',
  countryCode = '',
  nights = 3,
  travellers = 2,
} = {}) {
  const safeNights = Math.max(0, Number(nights) || 0)
  const safeTravellers = Math.max(1, Math.min(12, Number(travellers) || 1))
  const multiplier = getDestinationStayMultiplier(destination, countryCode)

  return STAY_CARD_CATALOG.map((item) => {
    const unitNightMin = roundTo100(item.baseNightMin * multiplier)
    const unitNightMax = Math.max(
      unitNightMin + 200,
      roundTo100(item.baseNightMax * multiplier),
    )

    const unitsNeeded = Math.max(
      1,
      Math.ceil(safeTravellers / (item.guestsPerUnit || 2)),
    )

    const totalMin = unitNightMin * unitsNeeded * safeNights
    const totalMax = unitNightMax * unitsNeeded * safeNights

    const unitNoun = item.pricingBasis === 'per_bed' ? 'bed' : 'room'
    const unitPlural = unitsNeeded === 1 ? unitNoun : `${unitNoun}s`
    const nightLabel = safeNights === 1 ? '1 night' : `${safeNights} nights`

    return {
      ...item,
      unitsNeeded,
      nights: safeNights,
      unitNightMin,
      unitNightMax,
      totalMin,
      totalMax,
      nightlyRangeLabel: `Est. ${formatINR(unitNightMin)} – ${formatINR(unitNightMax)} / night`,
      totalRangeLabel: `Est. ${formatINR(totalMin)} – ${formatINR(totalMax)} total`,
      basisLabel: `Per ${unitNoun} · ${unitsNeeded} ${unitPlural} · ${nightLabel}`,
    }
  })
}

