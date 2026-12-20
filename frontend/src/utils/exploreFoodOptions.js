import { TRAVEL_MEDIA } from '../data/travelMedia.js'
import { formatDestinationName, formatINR } from './plannerHelpers.js'
import { getDestinationStayMultiplier } from './stayOptions.js'

const DESTINATION_ATTRACTIONS = {
  goa: [
    {
      id: 'goa-fontainhas',
      title: 'Fontainhas Heritage Quarter',
      tier: 'Free',
      subtitle: 'Pastel Portuguese-era lanes in Panaji',
      costMin: 0,
      costMax: 0,
      image: TRAVEL_MEDIA.goa.src,
    },
    {
      id: 'goa-aguada',
      title: 'Aguada Fort & Headland',
      tier: 'Budget',
      subtitle: '17th-century coastal fort & sea views',
      costMin: 50,
      costMax: 250,
      image: TRAVEL_MEDIA.heroCoastal.src,
    },
    {
      id: 'goa-palolem',
      title: 'South Goa Coves & Beaches',
      tier: 'Free',
      subtitle: 'Calm crescent bays & sunset shores',
      costMin: 0,
      costMax: 200,
      image: TRAVEL_MEDIA.goa.src,
    },
    {
      id: 'goa-spice',
      title: 'Spice Plantation & Old Goa',
      tier: 'Standard',
      subtitle: 'Guided spice farm & basilica circuit',
      costMin: 500,
      costMax: 950,
      image: TRAVEL_MEDIA.bali.src,
    },
  ],
  kashmir: [
    {
      id: 'kas-dal',
      title: 'Dal Lake Shikara Ride',
      tier: 'Budget',
      subtitle: 'Calm morning wooden boat cruise',
      costMin: 400,
      costMax: 800,
      image: TRAVEL_MEDIA.kashmir.src,
    },
    {
      id: 'kas-mughal',
      title: 'Srinagar Mughal Gardens',
      tier: 'Budget',
      subtitle: 'Nishat & Shalimar terraced gardens',
      costMin: 100,
      costMax: 300,
      image: TRAVEL_MEDIA.kashmir.src,
    },
    {
      id: 'kas-gulmarg',
      title: 'Gulmarg Gondola & Meadows',
      tier: 'Premium',
      subtitle: 'High-altitude alpine cable car & ridge',
      costMin: 1600,
      costMax: 2600,
      image: TRAVEL_MEDIA.switzerland.src,
    },
    {
      id: 'kas-pahalgam',
      title: 'Pahalgam Lidder Valley',
      tier: 'Standard',
      subtitle: 'Riverside pine trails & viewpoints',
      costMin: 300,
      costMax: 700,
      image: TRAVEL_MEDIA.manali.src,
    },
  ],
  manali: [
    {
      id: 'man-hadimba',
      title: 'Hadimba Temple & Cedar Forest',
      tier: 'Free',
      subtitle: 'Ancient pagoda shrine in deodar woods',
      costMin: 0,
      costMax: 150,
      image: TRAVEL_MEDIA.manali.src,
    },
    {
      id: 'man-old',
      title: 'Old Manali Riverside Walk',
      tier: 'Free',
      subtitle: 'Mountain village lanes & valley views',
      costMin: 0,
      costMax: 0,
      image: TRAVEL_MEDIA.manali.src,
    },
    {
      id: 'man-solang',
      title: 'Solang Valley & Alpine Ridge',
      tier: 'Standard',
      subtitle: 'Snow-line valley & ropeway access',
      costMin: 600,
      costMax: 1400,
      image: TRAVEL_MEDIA.ladakh.src,
    },
  ],
  delhi: [
    {
      id: 'del-humayun',
      title: "Humayun's Tomb & Gardens",
      tier: 'Budget',
      subtitle: 'UNESCO Mughal garden-tomb architecture',
      costMin: 100,
      costMax: 650,
      image: TRAVEL_MEDIA.japan.src,
    },
    {
      id: 'del-old',
      title: 'Old Delhi & Jama Masjid',
      tier: 'Free',
      subtitle: 'Historic bazaars & grand courtyard mosque',
      costMin: 0,
      costMax: 200,
      image: TRAVEL_MEDIA.vietnam.src,
    },
    {
      id: 'del-qutub',
      title: 'Qutub Minar & Mehrauli',
      tier: 'Budget',
      subtitle: '12th-century sandstone tower & ruins',
      costMin: 100,
      costMax: 650,
      image: TRAVEL_MEDIA.japan.src,
    },
    {
      id: 'del-lodhi',
      title: 'Lodhi Gardens & Art District',
      tier: 'Free',
      subtitle: 'Heritage tombs & open-air murals',
      costMin: 0,
      costMax: 0,
      image: TRAVEL_MEDIA.bali.src,
    },
  ],
  jaipur: [
    {
      id: 'jai-amber',
      title: 'Amber Fort & Stepwells',
      tier: 'Budget',
      subtitle: 'Hilltop Rajput fortress & courtyards',
      costMin: 200,
      costMax: 750,
      image: TRAVEL_MEDIA.kashmir.src,
    },
    {
      id: 'jai-hawa',
      title: 'Hawa Mahal & Pink City',
      tier: 'Budget',
      subtitle: 'Iconic facade & walled city bazaars',
      costMin: 100,
      costMax: 450,
      image: TRAVEL_MEDIA.japan.src,
    },
    {
      id: 'jai-nahargarh',
      title: 'Nahargarh Sunset Overlook',
      tier: 'Budget',
      subtitle: 'Panoramic Aravalli ridge views',
      costMin: 100,
      costMax: 350,
      image: TRAVEL_MEDIA.ladakh.src,
    },
  ],
}

const FOOD_TIERS = [
  {
    id: 'food-street',
    name: 'Street Food & Local Stalls',
    tier: 'Budget',
    subtitle: 'Markets, snacks & quick local plates',
    baseDayMin: 300,
    baseDayMax: 600,
    image: TRAVEL_MEDIA.vietnam.src,
  },
  {
    id: 'food-cafes',
    name: 'Local Eateries & Cafes',
    tier: 'Value',
    subtitle: 'Popular neighbourhood cafes & thalis',
    baseDayMin: 650,
    baseDayMax: 1150,
    image: TRAVEL_MEDIA.goa.src,
  },
  {
    id: 'food-casual',
    name: 'Casual Regional Dining',
    tier: 'Comfort',
    subtitle: 'Sit-down regional & coastal restaurants',
    baseDayMin: 1250,
    baseDayMax: 2100,
    image: TRAVEL_MEDIA.bali.src,
  },
  {
    id: 'food-premium',
    name: 'Chef & Fine Dining',
    tier: 'Premium',
    subtitle: 'Tasting menus & waterfront dining',
    baseDayMin: 2600,
    baseDayMax: 4500,
    image: TRAVEL_MEDIA.japan.src,
  },
]

export function buildDestinationChoiceKey(destination = '') {
  return formatDestinationName(destination).toLowerCase()
}

function matchCuratedAttractionKey(destination = '') {
  const lower = String(destination || '').toLowerCase()
  if (lower.includes('goa') || lower.includes('panaji')) return 'goa'
  if (lower.includes('kashmir') || lower.includes('srinagar') || lower.includes('gulmarg')) {
    return 'kashmir'
  }
  if (lower.includes('manali') || lower.includes('kullu')) return 'manali'
  if (lower.includes('delhi')) return 'delhi'
  if (lower.includes('jaipur')) return 'jaipur'
  return ''
}

function roundTo50(value) {
  return Math.max(0, Math.round(value / 50) * 50)
}

export function buildExploreAttractionCards({
  destination = '',
  countryCode = '',
  travellers = 2,
  previewImage = '',
} = {}) {
  const safeTravellers = Math.max(1, Math.min(12, Number(travellers) || 1))
  const curatedKey = matchCuratedAttractionKey(destination)
  const shortDest =
    formatDestinationName(String(destination || '').split(',')[0]) || 'Destination'
  const multiplier = getDestinationStayMultiplier(destination, countryCode)

  const baseList = curatedKey
    ? DESTINATION_ATTRACTIONS[curatedKey]
    : [
        {
          id: 'gen-old-town',
          title: `${shortDest} Historic Quarter`,
          tier: 'Free',
          subtitle: 'Self-guided heritage & architecture walk',
          costMin: 0,
          costMax: 0,
          image: previewImage || TRAVEL_MEDIA.goa.src,
        },
        {
          id: 'gen-viewpoint',
          title: `${shortDest} Scenic Overlook`,
          tier: 'Budget',
          subtitle: 'Waterfront promenade or city viewpoint',
          costMin: Math.round(150 * multiplier),
          costMax: Math.round(400 * multiplier),
          image: previewImage || TRAVEL_MEDIA.heroCoastal.src,
        },
        {
          id: 'gen-museum',
          title: `${shortDest} Cultural Museum`,
          tier: 'Standard',
          subtitle: 'Regional history, art & galleries',
          costMin: Math.round(350 * multiplier),
          costMax: Math.round(800 * multiplier),
          image: TRAVEL_MEDIA.japan.src,
        },
        {
          id: 'gen-nature',
          title: `${shortDest} Nature & Sunset Spot`,
          tier: 'Budget',
          subtitle: 'Parks, botanical trails or evening market',
          costMin: Math.round(100 * multiplier),
          costMax: Math.round(350 * multiplier),
          image: TRAVEL_MEDIA.manali.src,
        },
      ]

  return baseList.map((item) => {
    const unitMin = item.costMin === 0 ? 0 : roundTo50(item.costMin)
    const unitMax = item.costMax === 0 ? 0 : Math.max(unitMin, roundTo50(item.costMax))
    const totalMin = unitMin * safeTravellers
    const totalMax = unitMax * safeTravellers

    const unitCostLabel =
      unitMax === 0
        ? 'Est. Free (₹0)'
        : unitMin === unitMax
          ? `Est. ${formatINR(unitMin)} / person`
          : `Est. ${formatINR(unitMin)} – ${formatINR(unitMax)} / person`

    const totalCostLabel =
      totalMax === 0
        ? 'Group: Free'
        : `Group (${safeTravellers}): Est. ${formatINR(totalMin)} – ${formatINR(totalMax)}`

    return {
      ...item,
      unitMin,
      unitMax,
      totalMin,
      totalMax,
      unitCostLabel,
      totalCostLabel,
    }
  })
}

export function buildFoodPreferenceCards({
  destination = '',
  countryCode = '',
  days = 3,
  travellers = 2,
} = {}) {
  const safeDays = Math.max(1, Number(days) || 1)
  const safeTravellers = Math.max(1, Math.min(12, Number(travellers) || 1))
  const multiplier = getDestinationStayMultiplier(destination, countryCode)

  return FOOD_TIERS.map((item) => {
    const perPersonDayMin = Math.max(150, roundTo50(item.baseDayMin * multiplier))
    const perPersonDayMax = Math.max(
      perPersonDayMin + 100,
      roundTo50(item.baseDayMax * multiplier),
    )
    const totalMin = perPersonDayMin * safeDays * safeTravellers
    const totalMax = perPersonDayMax * safeDays * safeTravellers

    return {
      ...item,
      perPersonDayMin,
      perPersonDayMax,
      totalMin,
      totalMax,
      dailyLabel: `Est. ${formatINR(perPersonDayMin)} – ${formatINR(perPersonDayMax)} / person / day`,
      totalLabel: `Group (${safeTravellers} · ${safeDays}d): Est. ${formatINR(totalMin)} – ${formatINR(totalMax)}`,
    }
  })
}

export function buildInterestsFromExploreFood({
  attractions = [],
  foodPreferences = [],
} = {}) {
  return [...attractions, ...foodPreferences]
    .map((v) => String(v || '').trim())
    .filter(Boolean)
    .slice(0, 10)
}
