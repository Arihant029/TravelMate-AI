import { TRAVEL_MEDIA } from './travelMedia.js'
import {
  calculateTripDays,
  formatDateRangeLabel,
  formatDestinationName,
  formatINR,
} from '../utils/plannerHelpers.js'

/**
 * PLACEHOLDER / MOCK DATA FOR PHASE 2 (AI TRIP PLANNER).
 * Uses local photography from `TRAVEL_MEDIA` for supported destinations and
 * provides neutral fallback metadata for unsupported destinations.
 * Live Gemini AI, Open-Meteo, and external image APIs will replace this in later phases.
 */

export const SUPPORTED_DESTINATIONS = {
  goa: {
    id: 'goa',
    keywords: ['goa', 'panaji', 'palolem', 'agonda', 'fontainhas', 'madgaon'],
    chipLabel: 'Goa · 3 Days · ₹10,000',
    prompt: 'Plan a 3-day coastal & heritage escape to Goa under ₹10,000',
    departure: 'Bengaluru (BLR)',
    dest: 'Goa, India',
    days: 3,
    budget: 10000,
    image: TRAVEL_MEDIA.goa.src,
    imageAlt: TRAVEL_MEDIA.goa.alt,
    region: 'Coastal Retreat',
    season: 'Nov – Mar',
    caption:
      'Coastal coves, heritage neighbourhoods, and relaxed seaside exploration.',
    interests: ['Coastal & Coves', 'Heritage Walks'],
    accommodation: 'Boutique Stay',
    transport: 'Train',
  },
  kashmir: {
    id: 'kashmir',
    keywords: ['kashmir', 'srinagar', 'gulmarg', 'pahalgam', 'dal lake'],
    chipLabel: 'Kashmir · 5 Days · ₹19,000',
    prompt: 'Plan a 5-day Kashmir houseboat & Gulmarg valley trip under ₹19,000',
    departure: 'New Delhi (DEL)',
    dest: 'Srinagar & Gulmarg, Kashmir',
    days: 5,
    budget: 19000,
    image: TRAVEL_MEDIA.kashmir.src,
    imageAlt: TRAVEL_MEDIA.kashmir.alt,
    region: 'Himalayan Valleys',
    season: 'Apr – Oct',
    caption:
      'Alpine valleys, lakeside mornings, and high-altitude mountain passes.',
    interests: ['Mountain Trails', 'Wellness & Slow Pace'],
    accommodation: 'Heritage Villa',
    transport: 'Direct Flight',
  },
  manali: {
    id: 'manali',
    keywords: ['manali', 'kullu', 'solang', 'himachal', 'rohtang'],
    chipLabel: 'Manali · 4 Days · ₹13,000',
    prompt: 'Plan a 4-day mountain escape to Manali under ₹13,000',
    departure: 'Chandigarh (IXC)',
    dest: 'Manali, Himachal Pradesh',
    days: 4,
    budget: 13000,
    image: TRAVEL_MEDIA.manali.src,
    imageAlt: TRAVEL_MEDIA.manali.alt,
    region: 'Alpine Escape',
    season: 'Mar – Jun',
    caption:
      'Cedar mountain valleys, riverside trails, and Himalayan viewpoints.',
    interests: ['Mountain Trails', 'Local Culinary'],
    accommodation: 'Eco-Lodge',
    transport: 'Private Cab',
  },
  japan: {
    id: 'japan',
    keywords: ['japan', 'tokyo', 'kyoto', 'osaka', 'hakone'],
    chipLabel: 'Japan · 7 Days · ₹1,28,000',
    prompt:
      'Plan a 7-day cultural and rail journey through Tokyo & Kyoto, Japan under ₹1,28,000',
    departure: 'Mumbai (BOM)',
    dest: 'Tokyo & Kyoto, Japan',
    days: 7,
    budget: 128000,
    image: TRAVEL_MEDIA.japan.src,
    imageAlt: TRAVEL_MEDIA.japan.alt,
    region: 'Heritage & Rail',
    season: 'Mar – Nov',
    caption:
      'Historic temple districts, high-speed rail corridors, and neighbourhood dining.',
    interests: ['Heritage Walks', 'Scenic Rail', 'Local Culinary'],
    accommodation: 'Boutique Stay',
    transport: 'Train',
  },
  switzerland: {
    id: 'switzerland',
    keywords: [
      'switzerland',
      'swiss',
      'lucerne',
      'lauterbrunnen',
      'zurich',
      'interlaken',
      'bernina',
    ],
    chipLabel: 'Switzerland · 7 Days',
    prompt: 'Plan a 7-day scenic rail trip across Switzerland under ₹1,45,000',
    departure: 'New Delhi (DEL)',
    dest: 'Lucerne & Lauterbrunnen, Switzerland',
    days: 7,
    budget: 145000,
    image: TRAVEL_MEDIA.switzerland.src,
    imageAlt: TRAVEL_MEDIA.switzerland.alt,
    region: 'Alpine Rail',
    season: 'May – Sep',
    caption:
      'Panoramic mountain rail routes, glacial valleys, and lakeside towns.',
    interests: ['Scenic Rail', 'Mountain Trails'],
    accommodation: 'Boutique Stay',
    transport: 'Train',
  },
  bali: {
    id: 'bali',
    keywords: ['bali', 'ubud', 'uluwatu', 'nusa penida', 'seminyak'],
    chipLabel: 'Bali · 6 Days',
    prompt: 'Plan a 6-day trip to Bali featuring Ubud and Uluwatu under ₹46,000',
    departure: 'Bengaluru (BLR)',
    dest: 'Ubud & Uluwatu, Bali',
    days: 6,
    budget: 46000,
    image: TRAVEL_MEDIA.bali.src,
    imageAlt: TRAVEL_MEDIA.bali.alt,
    region: 'Island Sanctuary',
    season: 'Apr – Oct',
    caption:
      'Terraced upland landscapes, coastal cliffs, and slow-paced retreats.',
    interests: ['Wellness & Slow Pace', 'Coastal & Coves'],
    accommodation: 'Eco-Lodge',
    transport: 'Local Scooter',
  },
  vietnam: {
    id: 'vietnam',
    keywords: ['vietnam', 'ha long', 'halong', 'hanoi', 'hoi an', 'ninh binh'],
    chipLabel: 'Vietnam · 5 Days',
    prompt: 'Plan a 5-day scenic trip to Vietnam under ₹45,000',
    departure: 'Kolkata (CCU)',
    dest: 'Hanoi & Ha Long Bay, Vietnam',
    days: 5,
    budget: 45000,
    image: TRAVEL_MEDIA.vietnam.src,
    imageAlt: TRAVEL_MEDIA.vietnam.alt,
    region: 'Karst Coastline',
    season: 'Sep – Nov',
    caption:
      'Limestone bay waters, lantern-lit old quarters, and coastal routes.',
    interests: ['Coastal & Coves', 'Local Culinary'],
    accommodation: 'Boutique Stay',
    transport: 'Direct Flight',
  },
  ladakh: {
    id: 'ladakh',
    keywords: ['ladakh', 'leh', 'pangong', 'nubra'],
    chipLabel: 'Ladakh · 6 Days',
    prompt: 'Plan a 6-day high-altitude trip to Ladakh under ₹28,000',
    departure: 'New Delhi (DEL)',
    dest: 'Leh & Pangong, Ladakh',
    days: 6,
    budget: 28000,
    image: TRAVEL_MEDIA.ladakh.src,
    imageAlt: TRAVEL_MEDIA.ladakh.alt,
    region: 'High-Altitude Lakes',
    season: 'Jun – Sep',
    caption:
      'High-altitude alpine lakes, mountain passes, and monastery valleys.',
    interests: ['Mountain Trails', 'Wellness & Slow Pace'],
    accommodation: 'Eco-Lodge',
    transport: 'Private Cab',
  },
}

// Keep backwards-compatible alias if imported elsewhere
export const PLANNER_PRESETS = SUPPORTED_DESTINATIONS

export const QUICK_PRESET_KEYS = ['goa', 'kashmir', 'manali', 'japan']

export const TRAVEL_INTEREST_OPTIONS = [
  'Coastal & Coves',
  'Heritage Walks',
  'Local Culinary',
  'Scenic Rail',
  'Wellness & Slow Pace',
  'Mountain Trails',
]

export const ACCOMMODATION_OPTIONS = [
  'AI Recommended',
  'Budget Hotel',
  'Hostel',
  'Boutique Stay',
  'Eco-Lodge',
  'Heritage Villa',
]

export const ACCOMMODATION_DETAILS = {
  'AI Recommended': 'Best fit for your budget',
  'Budget Hotel': 'Clean, affordable rooms',
  Hostel: 'Social & lowest-cost beds',
  'Boutique Stay': 'Curated local character',
  'Eco-Lodge': 'Nature-focused retreats',
  'Heritage Villa': 'Historic architecture',
}

export const TRANSPORT_OPTIONS = [
  'AI Recommended',
  'Train',
  'Bus',
  'Direct Flight',
  'Private Cab',
  'Local Scooter',
]

export const NEUTRAL_PLANNER_DEFAULTS = {
  departure: 'New Delhi (DEL)',
  days: 4,
  budget: 25000,
  interests: [],
  accommodation: 'AI Recommended',
  transport: 'AI Recommended',
}

/**
 * Matches a destination string or prompt against the 8 locally stored destinations.
 * Returns null for unsupported destinations (e.g., Delhi, Paris) so Goa data never leaks.
 */
export function findSupportedDestination(destinationId = '', queryText = '') {
  if (destinationId && SUPPORTED_DESTINATIONS[destinationId]) {
    return SUPPORTED_DESTINATIONS[destinationId]
  }
  const normalized = String(queryText || '').toLowerCase()
  if (!normalized) return null

  for (const item of Object.values(SUPPORTED_DESTINATIONS)) {
    if (item.keywords.some((kw) => normalized.includes(kw))) {
      return item
    }
  }
  return null
}

/**
 * Builds destination preview card data dynamically.
 * Uses local destination photography when supported, and a neutral travel
 * placeholder when the destination has no local photo yet.
 */
export function buildDestinationPreview(destinationName, destinationId = '') {
  const cleanName = String(destinationName || '').trim()
  const matched = findSupportedDestination(destinationId, cleanName)

  if (matched) {
    return {
      image: matched.image,
      imageAlt: matched.imageAlt,
      region: matched.region,
      season: `Season: ${matched.season}`,
      weatherBadge: 'Weather Pending API',
      title: cleanName || matched.dest,
      caption: matched.caption,
      isPlaceholder: false,
    }
  }

  return {
    image: null,
    imageAlt: '',
    region: 'Custom Destination',
    season: 'Placeholder Preview',
    weatherBadge: 'Weather Pending API',
    title: cleanName || 'Choose a Destination',
    caption:
      'Neutral travel preview for custom destinations. Dynamic destination photography and seasonal insights will load once external travel APIs are connected.',
    isPlaceholder: true,
  }
}

/**
 * Builds destination-relevant simulated AI Agent Activity steps without
 * inventing unverified attractions, temperatures, or vendor prices.
 */
export function buildSimulatedAgentSteps({
  form,
  isSimulating,
  activeStepIndex,
  hasCompletedSimulation,
}) {
  const destLabel = formatDestinationName(form.destination) || 'your destination'
  const depLabel = formatDestinationName(form.departure) || 'your departure city'
  const days = calculateTripDays(form.startDate, form.endDate)
  const dateRange = formatDateRangeLabel(form.startDate, form.endDate)
  const perDay = Math.round(form.budget / days)
  const perTraveller = Math.round(form.budget / Math.max(1, form.travellers))
  const travellerLabel = form.travellers === 1 ? '1 adult' : `${form.travellers} adults`
  const interestsLabel =
    form.interests.length > 0 ? form.interests.join(', ') : 'general sightseeing'

  const getStepStatus = (stepIdx, idleLabel, doneLabel) => {
    if (isSimulating) {
      if (activeStepIndex === stepIdx) return 'Simulating…'
      if (activeStepIndex > stepIdx) return doneLabel
      return 'Queued'
    }
    return hasCompletedSimulation ? doneLabel : idleLabel
  }

  return [
    {
      id: 'research',
      title: 'Destination Research',
      status: getStepStatus(0, 'Ready (Mock)', 'Simulated'),
      description: `Scoping ${destLabel} around ${interestsLabel} and ${form.accommodation.toLowerCase()} options. Live place discovery connects via travel APIs later.`,
    },
    {
      id: 'weather',
      title: 'Weather Analysis',
      status: getStepStatus(1, 'Pending API', 'Simulated'),
      description: `Prepared ${days}-day forecast window for ${destLabel} (${dateRange}). Live Open-Meteo conditions will sync automatically in a later phase.`,
    },
    {
      id: 'budget',
      title: 'Budget Optimisation',
      status: getStepStatus(
        2,
        `${formatINR(form.budget)} cap`,
        `${formatINR(form.budget)} target`,
      ),
      description: `Simulated target envelope of ${formatINR(form.budget)} (~${formatINR(perDay)}/day · ~${formatINR(perTraveller)}/traveller) for ${travellerLabel} via ${form.transport.toLowerCase()}.`,
    },
    {
      id: 'itinerary',
      title: 'Itinerary Generation',
      status: getStepStatus(3, 'Standby', 'Simulated Draft'),
      description: `Ready to sequence a ${days}-day ${destLabel} route from ${depLabel}. Real day-by-day generation will run via Gemini API in a later phase.`,
    },
  ]
}

/**
 * Builds honest processing-stage steps for the real Gemini AI backend workflow
 * without claiming live web research or live weather retrieval.
 */
export function buildPlannerWorkflowSteps({
  form,
  stage = 'idle',
  estimatedTotalINR = null,
}) {
  const destLabel = formatDestinationName(form.destination) || 'your destination'
  const depLabel = formatDestinationName(form.departure) || 'your departure city'
  const days = calculateTripDays(form.startDate, form.endDate)
  const dateRange = formatDateRangeLabel(form.startDate, form.endDate)
  const perDay = Math.round(form.budget / days)
  const perTraveller = Math.round(form.budget / Math.max(1, form.travellers))
  const travellerLabel = form.travellers === 1 ? '1 adult' : `${form.travellers} adults`
  const interestsLabel =
    form.interests.length > 0 ? form.interests.join(', ') : 'general sightseeing'

  const isGenerating = stage === 'generating'
  const isSuccess = stage === 'success'
  const isError = stage === 'error'

  return [
    {
      id: 'research',
      title: 'Parameter Validation',
      state: isGenerating || isSuccess ? 'done' : 'idle',
      status: isGenerating || isSuccess ? 'Validated' : 'Ready',
      description: `Prepared ${days}-day request for ${destLabel} from ${depLabel} (${dateRange}, ${travellerLabel}) focused on ${interestsLabel}.`,
    },
    {
      id: 'budget',
      title: 'Budget Envelope',
      state: isGenerating || isSuccess ? 'done' : 'idle',
      status: isSuccess && estimatedTotalINR != null
        ? `Est. ${formatINR(estimatedTotalINR)}`
        : `${formatINR(form.budget)} cap`,
      description: `Target ceiling ${formatINR(form.budget)} (~${formatINR(perDay)}/day · ~${formatINR(perTraveller)}/traveller) with ${form.accommodation.toLowerCase()} & ${form.transport.toLowerCase()}.`,
    },
    {
      id: 'itinerary',
      title: 'Gemini AI Synthesis',
      state: isGenerating ? 'running' : isSuccess ? 'done' : isError ? 'error' : 'idle',
      status: isGenerating
        ? 'Calling API…'
        : isSuccess
          ? 'Generated'
          : isError
            ? 'Failed'
            : 'Standby',
      description: isGenerating
        ? `Requesting structured ${days}-day itinerary JSON from Gemini backend…`
        : isSuccess
          ? `Structured ${days}-day itinerary received from Gemini AI (all costs shown as AI estimates).`
          : `Sends structured parameters to backend /api/trips/generate for Gemini AI planning.`,
    },
    {
      id: 'weather',
      title: 'Live Weather & Maps',
      state: 'idle',
      status: 'Not Connected',
      description: `Live Open-Meteo weather and Leaflet map routes will connect in a later milestone; dates (${dateRange}) are passed to Gemini as context only.`,
    },
  ]
}
