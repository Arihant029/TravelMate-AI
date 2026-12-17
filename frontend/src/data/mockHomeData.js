import { TRAVEL_MEDIA } from './travelMedia'

/**
 * PLACEHOLDER / MOCK DATA FOR PHASE 1 FRONTEND FOUNDATION.
 * Derived directly from the Stitch homepage design reference
 * (`travelmate_ai_homepage_cinematic_dark/code.html`).
 * Live backend, Supabase persistence, Gemini AI, and Open-Meteo APIs
 * will replace these values in later phases.
 */

export const HERO_BACKDROP = {
  image: TRAVEL_MEDIA.heroCoastal.src,
  alt: TRAVEL_MEDIA.heroCoastal.alt,
}

export const HERO_SUGGESTION_PILLS = [
  {
    id: 'kashmir',
    label: 'Kashmir · 5 Days',
    prompt: '5-day Kashmir houseboat & Gulmarg escape under ₹19,000',
  },
  {
    id: 'japan',
    label: 'Japan Rail · 7 Days',
    prompt: '7-day Japan autumn rail route through Tokyo & Kyoto',
  },
  {
    id: 'bali',
    label: 'Bali Sanctuary · 6 Days',
    prompt: '6-day Bali wellness & Ubud rice terrace retreat',
  },
]

/** Placeholder widget preview data shown on the hero right column */
export const HERO_WIDGET_PREVIEW = {
  budget: {
    status: 'On Track',
    amount: '₹9,450',
    subtitle: 'Goa · 3 Days · All-in',
  },
  weather: {
    temp: '28°C',
    title: 'Coastal Breeze',
    subtitle: 'Clear skies all weekend',
  },
  pick: {
    badge: 'Curated',
    title: 'Fontainhas Walk',
    subtitle: '7:30 AM · Quietest hour',
  },
}

/** Placeholder curated destinations shown in the asymmetrical Bento grid */
export const BENTO_DESTINATIONS = [
  {
    id: 'kashmir',
    name: 'Kashmir',
    eyebrow: 'Himalayan Valleys',
    priceBadge: 'From ₹18,500 · 5 Days',
    description:
      'Dawn shikara mornings on Dal Lake, Gulmarg alpine ridges & cedar houseboats.',
    prompt: 'Plan a 5-day trip to Kashmir under ₹19,000',
    image: TRAVEL_MEDIA.kashmir.src,
    alt: TRAVEL_MEDIA.kashmir.alt,
    featured: true,
    gridClass: 'md:col-span-6 lg:col-span-6 lg:row-span-2 min-h-[380px] lg:min-h-[520px]',
  },
  {
    id: 'goa',
    name: 'Goa',
    priceBadge: 'From ₹9,800 · 3 Days',
    description: 'Konkan coves & Fontainhas walks.',
    prompt: 'Plan a 3-day trip to Goa under ₹10,000',
    image: TRAVEL_MEDIA.goa.src,
    alt: TRAVEL_MEDIA.goa.alt,
    compact: true,
    gridClass: 'md:col-span-3 lg:col-span-3 min-h-[250px]',
  },
  {
    id: 'manali',
    name: 'Manali',
    priceBadge: 'From ₹12,400 · 4 Days',
    description: 'Cedar trails & Solang ridges.',
    prompt: 'Plan a 4-day mountain trip to Manali under ₹13,000',
    image: TRAVEL_MEDIA.manali.src,
    alt: TRAVEL_MEDIA.manali.alt,
    compact: true,
    gridClass: 'md:col-span-3 lg:col-span-3 min-h-[250px]',
  },
  {
    id: 'japan',
    name: 'Japan',
    priceBadge: 'From ₹1,28,000 · 7 Days',
    description: 'Kyoto lantern alleys, Shinkansen bullet rail & Hakone ryokans.',
    prompt: 'Plan a 7-day cultural and rail journey through Tokyo and Kyoto, Japan',
    image: TRAVEL_MEDIA.japan.src,
    alt: TRAVEL_MEDIA.japan.alt,
    gridClass: 'md:col-span-6 lg:col-span-6 min-h-[250px]',
  },
  {
    id: 'switzerland',
    name: 'Switzerland',
    priceBadge: 'From ₹1,45,000 · 7 Days',
    description: 'Bernina Express viaducts, Lauterbrunnen valleys & lakeside promenades.',
    prompt: 'Plan a 7-day scenic rail trip across Switzerland',
    image: TRAVEL_MEDIA.switzerland.src,
    alt: TRAVEL_MEDIA.switzerland.alt,
    gridClass: 'md:col-span-3 lg:col-span-7 min-h-[290px]',
  },
  {
    id: 'bali',
    name: 'Bali',
    priceBadge: 'From ₹46,000 · 6 Days',
    description: 'Ubud emerald rice terraces & Uluwatu cliff sunsets.',
    prompt: 'Plan a 6-day trip to Bali featuring Ubud and Uluwatu',
    image: TRAVEL_MEDIA.bali.src,
    alt: TRAVEL_MEDIA.bali.alt,
    gridClass: 'md:col-span-3 lg:col-span-5 min-h-[290px]',
  },
]

export const WORKSPACE_CAPABILITIES = [
  {
    id: 'itinerary',
    icon: 'Route',
    title: 'AI Itinerary Planning',
    subtitle: 'Paced around transit & hours.',
  },
  {
    id: 'budget',
    icon: 'Wallet',
    title: 'Smart Budget Guardrails',
    subtitle: 'Live spend across stays & rail.',
  },
  {
    id: 'weather',
    icon: 'CloudSun',
    title: 'Real-Time Weather',
    subtitle: 'Auto-swaps outdoor stops.',
  },
  {
    id: 'maps',
    icon: 'Map',
    title: 'Interactive Travel Maps',
    subtitle: 'Pin-by-pin neighbourhood layers.',
  },
  {
    id: 'picks',
    icon: 'Sparkles',
    title: 'Personalised Picks',
    subtitle: 'Tailored to your travel taste.',
  },
  {
    id: 'adjustments',
    icon: 'RefreshCw',
    title: 'Smart Adjustments',
    subtitle: 'One-tap schedule rebalancing.',
  },
]

/** Placeholder 3-day itinerary preview data for the homepage dashboard card */
export const PREVIEW_ITINERARY = {
  title: 'Goa Coastal Escape · 3 Days',
  budgetSummary: '₹9,450 / ₹10,000',
  weatherSummary: '28°C Clear',
  routeMeta: {
    distance: '42 km total',
    stops: '3 curated stops',
    orderNote: 'Optimized order',
  },
  days: {
    1: [
      {
        time: '08:00 AM · Heritage',
        title: 'Fontainhas Morning Walk',
        desc: 'Pastel Portuguese lanes & local bakery coffee.',
        cost: '₹450',
      },
      {
        time: '01:30 PM · Stay Check-in',
        title: 'Agonda Boutique Eco-Cottage',
        desc: 'Quiet beachfront garden room, 2 nights.',
        cost: '₹4,800',
      },
      {
        time: '05:45 PM · Sunset',
        title: 'Cabo de Rama Cliff Point',
        desc: 'Golden-hour coastal overlook with zero crowds.',
        cost: '₹300',
      },
    ],
    2: [
      {
        time: '07:15 AM · Coast',
        title: 'Palolem Sunrise Kayak',
        desc: 'Calm morning bay paddle along Butterfly Beach.',
        cost: '₹700',
      },
      {
        time: '01:00 PM · Culinary',
        title: 'Canacona Coastal Thali',
        desc: 'Fresh catch & kokum curry by the palms.',
        cost: '₹650',
      },
      {
        time: '04:30 PM · Nature',
        title: 'Cola Lagoon Backwaters',
        desc: 'Emerald freshwater lagoon beside the sea.',
        cost: '₹350',
      },
    ],
    3: [
      {
        time: '09:30 AM · Hinterland',
        title: 'Sahakari Spice Plantation',
        desc: 'Shaded nutmeg & cardamom trail walk.',
        cost: '₹900',
      },
      {
        time: '02:00 PM · Crafts',
        title: 'Margao Heritage Market',
        desc: 'Azulejos tiles & roasted cashews.',
        cost: '₹600',
      },
      {
        time: '06:30 PM · Departure',
        title: 'Madgaon Rail Transfer',
        desc: 'Evening express connection home.',
        cost: '₹700',
      },
    ],
  },
}

export const HOW_IT_WORKS_STEPS = [
  {
    step: 'Step 01',
    icon: 'PenLine',
    title: 'Tell us your travel preferences',
    description:
      'Share your destination, budget ceiling, trip length, and pace in plain language.',
  },
  {
    step: 'Step 02',
    icon: 'Sparkles',
    title: 'Let AI plan your journey',
    description:
      'TravelMate AI builds a cohesive itinerary with stays, transit routes, and live cost guardrails.',
  },
  {
    step: 'Step 03',
    icon: 'Compass',
    title: 'Explore and manage your trip',
    description:
      'Inspect interactive maps, adjust stops on the fly, and stay ahead of weather changes.',
  },
]
