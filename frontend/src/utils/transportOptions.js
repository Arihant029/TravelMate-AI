import { formatDestinationName, formatINR } from './plannerHelpers.js'

export const TRANSPORT_TABS = [
  { id: 'Train', label: 'Train', modeValue: 'Train', pricingBasis: 'per_person' },
  { id: 'Flight', label: 'Flight', modeValue: 'Direct Flight', pricingBasis: 'per_person' },
  { id: 'Bus', label: 'Bus', modeValue: 'Bus', pricingBasis: 'per_person' },
  { id: 'Cab', label: 'Cab', modeValue: 'Private Cab', pricingBasis: 'per_vehicle' },
]

const TRANSPORT_CATALOG = {
  Train: [
    {
      id: 'train-sl',
      title: 'Sleeper Class (SL)',
      tier: 'Budget',
      subtitle: 'Non-AC sleeper berths',
      perKmMin: 0.55,
      perKmMax: 0.85,
      baseMin: 180,
      baseMax: 300,
    },
    {
      id: 'train-3a',
      title: 'AC 3-Tier (3A)',
      tier: 'Value',
      subtitle: 'Air-conditioned 3-tier berths',
      perKmMin: 1.35,
      perKmMax: 1.85,
      baseMin: 450,
      baseMax: 700,
    },
    {
      id: 'train-2a',
      title: 'AC 2-Tier (2A)',
      tier: 'Comfort',
      subtitle: 'Spacious AC 2-tier berths',
      perKmMin: 1.95,
      perKmMax: 2.6,
      baseMin: 650,
      baseMax: 950,
    },
    {
      id: 'train-cc',
      title: 'Chair Car / Express (CC)',
      tier: 'Express',
      subtitle: 'Daytime AC reserved seating',
      perKmMin: 1.8,
      perKmMax: 2.5,
      baseMin: 550,
      baseMax: 850,
    },
    {
      id: 'train-1a',
      title: 'AC First Class (1A)',
      tier: 'Premium',
      subtitle: 'Private lockable AC cabins',
      perKmMin: 3.1,
      perKmMax: 4.2,
      baseMin: 1100,
      baseMax: 1600,
    },
  ],
  Flight: [
    {
      id: 'flight-saver',
      title: 'Economy Saver',
      tier: 'Budget',
      subtitle: 'Cabin bag only · standard seat',
      perKmMin: 3.2,
      perKmMax: 4.8,
      baseMin: 2200,
      baseMax: 3400,
    },
    {
      id: 'flight-std',
      title: 'Standard Economy',
      tier: 'Value',
      subtitle: 'Cabin + check-in baggage',
      perKmMin: 3.9,
      perKmMax: 5.8,
      baseMin: 2700,
      baseMax: 4100,
    },
    {
      id: 'flight-flex',
      title: 'Flexi Economy',
      tier: 'Comfort',
      subtitle: 'Seat selection + meal included',
      perKmMin: 4.7,
      perKmMax: 6.9,
      baseMin: 3400,
      baseMax: 5100,
    },
    {
      id: 'flight-prem',
      title: 'Premium Economy',
      tier: 'Premium',
      subtitle: 'Extra legroom + priority boarding',
      perKmMin: 6.5,
      perKmMax: 9.2,
      baseMin: 4800,
      baseMax: 7200,
    },
    {
      id: 'flight-biz',
      title: 'Business Class',
      tier: 'Luxury',
      subtitle: 'Lounge access + wide recliner',
      perKmMin: 11.5,
      perKmMax: 16.5,
      baseMin: 8500,
      baseMax: 12500,
    },
  ],
  Bus: [
    {
      id: 'bus-nonac',
      title: 'Non-AC Seater',
      tier: 'Budget',
      subtitle: 'Standard intercity coach',
      perKmMin: 0.75,
      perKmMax: 1.1,
      baseMin: 160,
      baseMax: 260,
    },
    {
      id: 'bus-ac-seater',
      title: 'AC Seater',
      tier: 'Value',
      subtitle: 'Air-conditioned pushback seats',
      perKmMin: 1.15,
      perKmMax: 1.65,
      baseMin: 280,
      baseMax: 420,
    },
    {
      id: 'bus-semi',
      title: 'AC Semi-Sleeper',
      tier: 'Comfort',
      subtitle: 'Reclining seats with leg rest',
      perKmMin: 1.45,
      perKmMax: 2.05,
      baseMin: 360,
      baseMax: 540,
    },
    {
      id: 'bus-sleeper',
      title: 'AC Volvo Sleeper',
      tier: 'Premium',
      subtitle: 'Multi-axle AC sleeper berths',
      perKmMin: 1.85,
      perKmMax: 2.65,
      baseMin: 480,
      baseMax: 720,
    },
  ],
  Cab: [
    {
      id: 'cab-hatch',
      title: 'Hatchback',
      tier: 'Budget',
      subtitle: 'Up to 4 seats · compact luggage',
      seats: 4,
      perKmMin: 11,
      perKmMax: 14,
      baseMin: 600,
      baseMax: 900,
    },
    {
      id: 'cab-sedan',
      title: 'Sedan',
      tier: 'Value',
      subtitle: 'Up to 4 seats · comfortable boot',
      seats: 4,
      perKmMin: 13,
      perKmMax: 16.5,
      baseMin: 800,
      baseMax: 1150,
    },
    {
      id: 'cab-suv',
      title: 'SUV / Ertiga',
      tier: 'Comfort',
      subtitle: 'Up to 6 seats · highway comfort',
      seats: 6,
      perKmMin: 17,
      perKmMax: 21.5,
      baseMin: 1100,
      baseMax: 1550,
    },
    {
      id: 'cab-crysta',
      title: 'Innova Crysta',
      tier: 'Premium',
      subtitle: 'Up to 6 seats · extra legroom',
      seats: 6,
      perKmMin: 20,
      perKmMax: 25,
      baseMin: 1400,
      baseMax: 1950,
    },
    {
      id: 'cab-tempo',
      title: 'Tempo Traveller',
      tier: 'Group',
      subtitle: 'Up to 12 seats · group travel',
      seats: 12,
      perKmMin: 26,
      perKmMax: 33,
      baseMin: 2000,
      baseMax: 2800,
    },
  ],
}

export function buildTransportRouteKey(departure = '', destination = '') {
  const dep = formatDestinationName(departure).toLowerCase()
  const dest = formatDestinationName(destination).toLowerCase()
  return `${dep}|${dest}`
}

export function haversineDistanceKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180
  const R = 6371
  const dLat = toRad(lat2 - lat1)
  const dLon = toRad(lon2 - lon1)
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))
}

/**
 * Estimates one-way route distance in km from geocoded coordinates when available,
 * falling back to a conservative deterministic estimate when coordinates are pending.
 */
export function estimateRouteDistanceKm({
  departure = '',
  destination = '',
  departureCoords = null,
  destinationCoords = null,
} = {}) {
  if (
    Number.isFinite(departureCoords?.latitude) &&
    Number.isFinite(departureCoords?.longitude) &&
    Number.isFinite(destinationCoords?.latitude) &&
    Number.isFinite(destinationCoords?.longitude)
  ) {
    const straightKm = haversineDistanceKm(
      departureCoords.latitude,
      departureCoords.longitude,
      destinationCoords.latitude,
      destinationCoords.longitude,
    )
    return Math.max(40, Math.round(straightKm * 1.25))
  }

  const dep = String(departure || '').trim().toLowerCase()
  const dest = String(destination || '').trim().toLowerCase()
  if (dep && dest && dep === dest) return 60
  return 550
}

export function getDefaultTransportTab(transportValue = '') {
  const lower = String(transportValue || '').toLowerCase()
  if (lower.includes('flight')) return 'Flight'
  if (lower.includes('bus')) return 'Bus'
  if (lower.includes('cab') || lower.includes('car') || lower.includes('scooter')) {
    return 'Cab'
  }
  return 'Train'
}

function roundTo50(value) {
  return Math.max(100, Math.round(value / 50) * 50)
}

/**
 * Computes sorted (budget -> premium) estimated return-journey fare cards
 * for the selected transport tab, adapting to route distance and traveller count.
 */
export const OFFICIAL_BOOKING_LINKS = {
  Train: {
    url: 'https://www.irctc.co.in/nget/train-search',
    label: 'Check on IRCTC',
  },
  Bus: {
    url: 'https://www.redbus.in/',
    label: 'Check on redBus',
  },
  Cab: {
    url: 'https://www.savaari.com/',
    label: 'Check on Savaari',
  },
  Flight: {
    url: 'https://www.skyscanner.co.in/',
    label: 'Check Flights',
  },
}

export function buildTransportFareCards({
  tabId = 'Train',
  distanceKm = 550,
  travellers = 2,
  roundTrip = true,
} = {}) {
  const tabMeta =
    TRANSPORT_TABS.find((t) => t.id === tabId) || TRANSPORT_TABS[0]
  const items = TRANSPORT_CATALOG[tabMeta.id] || TRANSPORT_CATALOG.Train
  const safeDistance = Math.max(40, Number(distanceKm) || 550)
  const safeTravellers = Math.max(1, Math.min(12, Number(travellers) || 1))
  const legMultiplier = roundTrip ? 2 : 1

  return items.map((item) => {
    const unitMin = roundTo50(
      (item.baseMin + safeDistance * item.perKmMin) * legMultiplier,
    )
    const unitMax = Math.max(
      unitMin + 100,
      roundTo50((item.baseMax + safeDistance * item.perKmMax) * legMultiplier),
    )

    if (tabMeta.pricingBasis === 'per_vehicle') {
      const vehiclesNeeded = Math.max(
        1,
        Math.ceil(safeTravellers / (item.seats || 4)),
      )
      const totalMin = unitMin * vehiclesNeeded
      const totalMax = unitMax * vehiclesNeeded
      return {
        ...item,
        tabId: tabMeta.id,
        modeValue: tabMeta.modeValue,
        transportLabel: `${tabMeta.label} · ${item.title}`.slice(0, 60),
        pricingBasis: 'per_vehicle',
        vehiclesNeeded,
        unitMin,
        unitMax,
        totalMin,
        totalMax,
        unitPriceLabel: `Est. ${formatINR(unitMin)} – ${formatINR(unitMax)}`,
        totalPriceLabel: `Est. ${formatINR(totalMin)} – ${formatINR(totalMax)}`,
        pricingBasisLabel:
          vehiclesNeeded > 1
            ? `Per vehicle · Return (${vehiclesNeeded} vehicles)`
            : 'Per vehicle · Return',
        officialBookingUrl: OFFICIAL_BOOKING_LINKS[tabMeta.id]?.url || '',
        bookingProviderLabel: OFFICIAL_BOOKING_LINKS[tabMeta.id]?.label || '',
      }
    }

    const totalMin = unitMin * safeTravellers
    const totalMax = unitMax * safeTravellers

    return {
      ...item,
      tabId: tabMeta.id,
      modeValue: tabMeta.modeValue,
      transportLabel: `${tabMeta.label} · ${item.title}`.slice(0, 60),
      pricingBasis: 'per_person',
      vehiclesNeeded: 0,
      unitMin,
      unitMax,
      totalMin,
      totalMax,
      unitPriceLabel: `Est. ${formatINR(unitMin)} – ${formatINR(unitMax)}`,
      totalPriceLabel: `Est. ${formatINR(totalMin)} – ${formatINR(totalMax)}`,
      pricingBasisLabel: 'Per person · Return',
      officialBookingUrl: OFFICIAL_BOOKING_LINKS[tabMeta.id]?.url || '',
      bookingProviderLabel: OFFICIAL_BOOKING_LINKS[tabMeta.id]?.label || '',
    }
  })
}
