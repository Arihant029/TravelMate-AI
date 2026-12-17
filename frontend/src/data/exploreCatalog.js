import { TRAVEL_MEDIA } from './travelMedia.js'

/**
 * Curated Explore Destinations catalog (22 Indian & international destinations).
 * Uses local photography from TRAVEL_MEDIA where available; remaining entries
 * resolve dynamically via Wikimedia (`useDestinationMedia`) on demand.
 * Contains no fabricated ratings, live prices, or popularity stats.
 */

export const EXPLORE_CATEGORIES = [
  'All Destinations',
  'Beaches',
  'Mountains',
  'Adventure',
  'Heritage',
  'Nature',
  'City Escapes',
  'Romantic',
  'Budget Friendly',
]

export const CURATED_DESTINATIONS = [
  {
    slug: 'goa',
    name: 'Goa',
    country: 'India',
    region: 'Coastal Konkan',
    scope: 'domestic',
    recommendedDays: '3–4 Days',
    bestSeason: 'Nov – Mar',
    categories: ['Beaches', 'Heritage', 'Romantic', 'Budget Friendly'],
    description:
      'Palm-fringed Arabian Sea coves, pastel Portuguese lanes in Fontainhas, and laid-back coastal villages.',
    highlights: [
      'Fontainhas Latin Quarter heritage walk in Panaji',
      'Quiet South Goa beaches around Palolem and Agonda',
      'Spice plantations and coastal Konkan cuisine',
    ],
    localImage: TRAVEL_MEDIA.goa,
    plannerPresetId: 'goa',
  },
  {
    slug: 'kashmir',
    name: 'Kashmir',
    country: 'India',
    region: 'Himalayan Valleys',
    scope: 'domestic',
    recommendedDays: '5–6 Days',
    bestSeason: 'Apr – Oct',
    categories: ['Mountains', 'Nature', 'Romantic'],
    description:
      'Mirror-still Dal Lake mornings, cedar houseboats, and high alpine meadows in Gulmarg and Pahalgam.',
    highlights: [
      'Sunrise shikara ride across Dal Lake in Srinagar',
      'Gulmarg Gondola ascent to Apharwat alpine ridges',
      'Pine-lined riverside trails in Pahalgam',
    ],
    localImage: TRAVEL_MEDIA.kashmir,
    plannerPresetId: 'kashmir',
  },
  {
    slug: 'manali',
    name: 'Manali',
    country: 'India',
    region: 'Himachal Pradesh',
    scope: 'domestic',
    recommendedDays: '4–5 Days',
    bestSeason: 'Mar – Jun',
    categories: ['Mountains', 'Adventure', 'Nature', 'Budget Friendly'],
    description:
      'Deodar cedar forests, Beas river valleys, and high-altitude passes connecting to Solang and Atal Tunnel.',
    highlights: [
      'Old Manali timber cafés and Hadimba temple cedar grove',
      'Solang Valley mountain viewpoints and valley trails',
      'Naggar Castle and Kullu Valley panoramas',
    ],
    localImage: TRAVEL_MEDIA.manali,
    plannerPresetId: 'manali',
  },
  {
    slug: 'ladakh',
    name: 'Ladakh',
    country: 'India',
    region: 'Trans-Himalayan Plateau',
    scope: 'domestic',
    recommendedDays: '6–7 Days',
    bestSeason: 'Jun – Sep',
    categories: ['Mountains', 'Adventure', 'Nature'],
    description:
      'High-altitude desert passes, turquoise Pangong Tso waters, and centuries-old cliffside monasteries.',
    highlights: [
      'Pangong Tso glacial lake and Chang La mountain pass',
      'Nubra Valley sand dunes and Diskit Monastery',
      'Leh Old Town and Shanti Stupa sunset views',
    ],
    localImage: TRAVEL_MEDIA.ladakh,
    plannerPresetId: 'ladakh',
  },
  {
    slug: 'jaipur',
    name: 'Jaipur',
    country: 'India',
    region: 'Rajasthan',
    scope: 'domestic',
    recommendedDays: '3–4 Days',
    bestSeason: 'Oct – Mar',
    categories: ['Heritage', 'City Escapes', 'Budget Friendly'],
    description:
      'Terracotta-pink bazaars, hilltop Rajput forts, and intricate astronomical architecture.',
    highlights: [
      'Amer Fort ramparts and stepwell courtyards',
      'Hawa Mahal facade and Jantar Mantar observatory',
      'Johari Bazaar crafts and traditional Rajasthani thalis',
    ],
  },
  {
    slug: 'kerala',
    name: 'Kerala',
    country: 'India',
    region: 'Malabar Coast',
    scope: 'domestic',
    recommendedDays: '5–6 Days',
    bestSeason: 'Sep – Mar',
    categories: ['Nature', 'Beaches', 'Romantic'],
    description:
      'Palm-shaded Alleppey backwaters, Munnar tea estates, and historic Fort Kochi spice ports.',
    highlights: [
      'Alleppey backwater canoe and houseboat routes',
      'Munnar misty tea-plantation hills',
      'Fort Kochi Chinese fishing nets and spice warehouses',
    ],
  },
  {
    slug: 'new-delhi',
    name: 'New Delhi',
    country: 'India',
    region: 'National Capital Territory',
    scope: 'domestic',
    recommendedDays: '3–4 Days',
    bestSeason: 'Oct – Mar',
    categories: ['Heritage', 'City Escapes', 'Budget Friendly'],
    description:
      'Mughal sandstone monuments, tree-lined Lutyens boulevards, and vibrant Old Delhi food alleys.',
    highlights: [
      'Humayun’s Tomb, Qutub Minar, and Red Fort heritage',
      'Chandni Chowk culinary walks and Jama Masjid',
      'Lodhi Art District and Kartavya Path evening strolls',
    ],
  },
  {
    slug: 'mumbai',
    name: 'Mumbai',
    country: 'India',
    region: 'Maharashtra Coast',
    scope: 'domestic',
    recommendedDays: '3–4 Days',
    bestSeason: 'Nov – Feb',
    categories: ['City Escapes', 'Heritage', 'Beaches'],
    description:
      'Victorian Gothic seafronts, Art Deco promenades along Marine Drive, and bustling harbour ferries.',
    highlights: [
      'Marine Drive sunset and Colaba heritage precinct',
      'Gateway of India and Elephanta Caves ferry',
      'Bandra-Worli Sea Link and coastal café neighbourhoods',
    ],
  },
  {
    slug: 'bengaluru',
    name: 'Bengaluru',
    country: 'India',
    region: 'Deccan Plateau',
    scope: 'domestic',
    recommendedDays: '2–3 Days',
    bestSeason: 'Oct – Feb',
    categories: ['City Escapes', 'Nature', 'Budget Friendly'],
    description:
      'Rain-tree avenues, historic botanical gardens, and South Indian filter-coffee culture.',
    highlights: [
      'Lalbagh Botanical Garden and Cubbon Park morning walks',
      'Bangalore Palace and Tipu Sultan’s Summer Palace',
      'VV Puram street food and Indiranagar roasteries',
    ],
  },
  {
    slug: 'rishikesh',
    name: 'Rishikesh',
    country: 'India',
    region: 'Uttarakhand Foothills',
    scope: 'domestic',
    recommendedDays: '3–4 Days',
    bestSeason: 'Sep – Apr',
    categories: ['Adventure', 'Nature', 'Mountains', 'Budget Friendly'],
    description:
      'Emerald Ganga river gorges, suspension bridges, and Himalayan foothills ideal for rafting and trails.',
    highlights: [
      'Ganga Aarti at Triveni Ghat at dusk',
      'White-water river rafting and riverside camping',
      'Neer Garh waterfall hikes and Laxman Jhula views',
    ],
  },
  {
    slug: 'bali',
    name: 'Bali',
    country: 'Indonesia',
    region: 'Lesser Sunda Islands',
    scope: 'international',
    recommendedDays: '5–6 Days',
    bestSeason: 'Apr – Oct',
    categories: ['Beaches', 'Nature', 'Romantic', 'Adventure'],
    description:
      'Terraced emerald rice paddies in Ubud, volcanic highlands, and dramatic Uluwatu limestone cliffs.',
    highlights: [
      'Tegallalang rice terraces and Ubud forest temples',
      'Uluwatu cliffside sunset and Kecak dance',
      'Nusa Penida coastal viewpoints and coral coves',
    ],
    localImage: TRAVEL_MEDIA.bali,
    plannerPresetId: 'bali',
  },
  {
    slug: 'japan',
    name: 'Japan',
    country: 'Japan',
    region: 'Tokyo & Kyoto',
    scope: 'international',
    recommendedDays: '7–10 Days',
    bestSeason: 'Mar – Nov',
    categories: ['Heritage', 'City Escapes', 'Nature'],
    description:
      'Lantern-lit Kyoto wooden temples, Shinkansen rail corridors, and neon-bright Tokyo neighbourhoods.',
    highlights: [
      'Kiyomizu-dera and Fushimi Inari torii trails in Kyoto',
      'Shinkansen bullet-train corridor via Hakone',
      'Tokyo Shibuya, Asakusa, and Tsukiji food markets',
    ],
    localImage: TRAVEL_MEDIA.japan,
    plannerPresetId: 'japan',
  },
  {
    slug: 'switzerland',
    name: 'Switzerland',
    country: 'Switzerland',
    region: 'Swiss Alps',
    scope: 'international',
    recommendedDays: '6–8 Days',
    bestSeason: 'May – Sep',
    categories: ['Mountains', 'Nature', 'Romantic'],
    description:
      'Panoramic alpine rail viaducts, glacial waterfalls in Lauterbrunnen, and mirror-clear mountain lakes.',
    highlights: [
      'Bernina Express and Landwasser Viaduct rail route',
      'Lauterbrunnen Valley waterfalls and alpine villages',
      'Lake Lucerne promenade and Mount Pilatus views',
    ],
    localImage: TRAVEL_MEDIA.switzerland,
    plannerPresetId: 'switzerland',
  },
  {
    slug: 'thailand',
    name: 'Thailand',
    country: 'Thailand',
    region: 'Bangkok & Andaman Coast',
    scope: 'international',
    recommendedDays: '5–7 Days',
    bestSeason: 'Nov – Mar',
    categories: ['Beaches', 'Adventure', 'Budget Friendly', 'City Escapes'],
    description:
      'Gilded Chao Phraya river temples, vibrant night markets, and turquoise Andaman limestone bays.',
    highlights: [
      'Bangkok Grand Palace, Wat Arun, and river ferries',
      'Krabi and Railay Beach limestone sea cliffs',
      'Chiang Mai mountain temples and street food',
    ],
  },
  {
    slug: 'vietnam',
    name: 'Vietnam',
    country: 'Vietnam',
    region: 'Hanoi, Ha Long & Hoi An',
    scope: 'international',
    recommendedDays: '5–7 Days',
    bestSeason: 'Sep – Apr',
    categories: ['Nature', 'Heritage', 'Budget Friendly', 'Adventure'],
    description:
      'Misty Ha Long Bay limestone karsts, lantern-draped Hoi An streets, and bustling Hanoi coffee alleys.',
    highlights: [
      'Ha Long Bay overnight karst cruise',
      'Hoi An ancient riverside lantern town',
      'Ninh Binh limestone river caves and cycling paths',
    ],
    localImage: TRAVEL_MEDIA.vietnam,
    plannerPresetId: 'vietnam',
  },
  {
    slug: 'singapore',
    name: 'Singapore',
    country: 'Singapore',
    region: 'Southeast Asia',
    scope: 'international',
    recommendedDays: '3–4 Days',
    bestSeason: 'Year-round',
    categories: ['City Escapes', 'Nature'],
    description:
      'Biophilic Supertree gardens, hawker heritage food centres, and waterfront skyline architecture.',
    highlights: [
      'Gardens by the Bay Cloud Forest and Marina Bay',
      'UNESCO-listed hawker centres and Chinatown',
      'Sentosa coastal boardwalks and Botanic Gardens',
    ],
  },
  {
    slug: 'dubai',
    name: 'Dubai',
    country: 'UAE',
    region: 'Arabian Gulf',
    scope: 'international',
    recommendedDays: '4–5 Days',
    bestSeason: 'Nov – Mar',
    categories: ['City Escapes', 'Adventure', 'Romantic'],
    description:
      'Record-setting skyline towers, historic Al Fahidi wind-tower lanes, and golden desert dunes.',
    highlights: [
      'Downtown Dubai skyline and Dubai Fountain promenade',
      'Al Fahidi Historical Neighbourhood and abra creek crossing',
      'Desert dune conservation reserve at sunset',
    ],
  },
  {
    slug: 'paris',
    name: 'Paris',
    country: 'France',
    region: 'Île-de-France',
    scope: 'international',
    recommendedDays: '4–5 Days',
    bestSeason: 'Apr – Oct',
    categories: ['Heritage', 'City Escapes', 'Romantic'],
    description:
      'Seine riverbookstalls, Haussmann boulevards, world-class art museums, and neighbourhood patisseries.',
    highlights: [
      'Eiffel Tower Champ de Mars and Seine river walk',
      'Louvre courtyard and Musée d’Orsay galleries',
      'Montmartre cobblestone lanes and Le Marais cafés',
    ],
  },
  {
    slug: 'london',
    name: 'London',
    country: 'United Kingdom',
    region: 'Greater London',
    scope: 'international',
    recommendedDays: '4–5 Days',
    bestSeason: 'May – Sep',
    categories: ['Heritage', 'City Escapes'],
    description:
      'Thames riverside landmarks, Royal Parks, historic markets, and centuries of maritime history.',
    highlights: [
      'Tower Bridge, South Bank walk, and Borough Market',
      'British Museum and Westminster Abbey precinct',
      'Hyde Park, Greenwich Observatory, and West End',
    ],
  },
  {
    slug: 'maldives',
    name: 'Maldives',
    country: 'Maldives',
    region: 'Indian Ocean Atolls',
    scope: 'international',
    recommendedDays: '4–5 Days',
    bestSeason: 'Nov – Apr',
    categories: ['Beaches', 'Romantic', 'Nature'],
    description:
      'Ring-shaped coral atolls, crystal-clear turquoise lagoons, and vibrant reef marine life.',
    highlights: [
      'Coral reef snorkeling in North Malé or Ari Atoll',
      'Sandbank sunset excursions and lagoon kayaking',
      'Local island guesthouses on Maafushi or Thulusdhoo',
    ],
  },
  {
    slug: 'italy',
    name: 'Italy',
    country: 'Italy',
    region: 'Rome, Florence & Amalfi',
    scope: 'international',
    recommendedDays: '7–9 Days',
    bestSeason: 'Apr – Oct',
    categories: ['Heritage', 'Romantic', 'City Escapes'],
    description:
      'Ancient Roman amphitheatres, Renaissance Tuscan piazzas, and cliffside Mediterranean villages.',
    highlights: [
      'Rome Colosseum, Pantheon, and Trastevere evenings',
      'Florence Duomo and Ponte Vecchio art walks',
      'Coastal cliff towns along Amalfi or Cinque Terre',
    ],
  },
  {
    slug: 'iceland',
    name: 'Iceland',
    country: 'Iceland',
    region: 'North Atlantic',
    scope: 'international',
    recommendedDays: '6–8 Days',
    bestSeason: 'Jun – Sep',
    categories: ['Nature', 'Adventure', 'Mountains'],
    description:
      'Volcanic black-sand beaches, thundering glacial waterfalls, and geothermal lagoons under vast skies.',
    highlights: [
      'Golden Circle geysers, Gullfoss, and Thingvellir rift',
      'South Coast black-sand beaches and Skógafoss',
      'Reykjavik harbour and geothermal hot springs',
    ],
  },
]

export function getDestinationBySlug(slug) {
  return CURATED_DESTINATIONS.find((item) => item.slug === slug) || null
}

export function slugifyDestination(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

export function filterCuratedDestinations({
  destinations = CURATED_DESTINATIONS,
  category = 'All Destinations',
  query = '',
} = {}) {
  const normQuery = String(query || '').trim().toLowerCase()

  return destinations.filter((dest) => {
    const matchesCategory =
      !category ||
      category === 'All Destinations' ||
      dest.categories.includes(category)

    if (!matchesCategory) return false
    if (!normQuery) return true

    const haystack = `${dest.name} ${dest.country} ${dest.region} ${dest.categories.join(' ')} ${dest.description}`.toLowerCase()
    return haystack.includes(normQuery)
  })
}
