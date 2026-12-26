import test from 'node:test'
import assert from 'node:assert/strict'
import {
  addDaysISO,
  buildPromptFromParams,
  calculateTripDays,
  calculateTripNights,
  computeEndDateForDuration,
  formatDestinationName,
  formatINR,
  getTodayISO,
  parseTravelPrompt,
} from '../src/utils/plannerHelpers.js'
import {
  buildPlannerWorkflowSteps,
  buildSimulatedAgentSteps,
  findSupportedDestination,
} from '../src/data/mockPlannerData.js'
import {
  generateTripItinerary,
  getOptionalAccessToken,
  TripApiError,
} from '../src/services/tripApiService.js'
import { sendConciergeMessage } from '../src/services/conciergeService.js'
import {
  extractActivitySearchCandidates,
  geocodeActivityLocation,
  geocodeDestination,
} from '../src/services/geocodingService.js'
import {
  deriveWeatherAdvisories,
  describeWmoCode,
  fetchDestinationWeather,
  matchTravelDateForecasts,
} from '../src/services/weatherService.js'
import {
  clearPlannerSession,
  isSessionOwnedBy,
  loadPlannerSessionForUser,
  savePlannerSession,
} from '../src/utils/tripStorage.js'
import {
  CURATED_DESTINATIONS,
  filterCuratedDestinations,
  getDestinationBySlug,
} from '../src/data/exploreCatalog.js'
import {
  fetchDestinationMedia,
  getCachedOrLocalDestinationMedia,
} from '../src/services/destinationMediaService.js'
import {
  buildTransportFareCards,
  buildTransportRouteKey,
  estimateRouteDistanceKm,
  getDefaultTransportTab,
} from '../src/utils/transportOptions.js'
import {
  buildStayFareCards,
  getDestinationStayMultiplier,
} from '../src/utils/stayOptions.js'
import {
  buildDestinationChoiceKey,
  buildExploreAttractionCards,
  buildFoodPreferenceCards,
  buildInterestsFromExploreFood,
} from '../src/utils/exploreFoodOptions.js'
import { computeLivePlannerBudget } from '../src/utils/liveBudgetEstimator.js'

test('formatDestinationName formats city names and preserves acronyms', () => {
  assert.equal(formatDestinationName('new delhi'), 'New Delhi')
  assert.equal(formatDestinationName('dubai, uae'), 'Dubai, UAE')
  assert.equal(formatDestinationName('  mumbai,   india '), 'Mumbai, India')
  assert.equal(formatDestinationName('bengaluru (blr)'), 'Bengaluru (BLR)')
})

test('parseTravelPrompt extracts departure, destination, days, budget, and travellers', () => {
  const parsed = parseTravelPrompt(
    'Plan a 4-day trip from jammu to new delhi under ₹15,000 for 3 adults',
  )
  assert.equal(parsed.departure, 'Jammu')
  assert.equal(parsed.destination, 'New Delhi')
  assert.equal(parsed.days, 4)
  assert.equal(parsed.budget, 15000)
  assert.equal(parsed.travellers, 3)
})

test('date helpers compute inclusive calendar days and nights (Dec 18-21 => 4 days, 3 nights)', () => {
  const today = getTodayISO()
  assert.match(today, /^\d{4}-\d{2}-\d{2}$/)
  const start = addDaysISO(today, 7)
  const end = addDaysISO(start, 3)
  assert.equal(calculateTripNights(start, end), 3)
  assert.equal(calculateTripDays(start, end), 4)
  assert.equal(calculateTripNights(start, start), 0)
  assert.equal(calculateTripDays(start, start), 1)
  assert.equal(computeEndDateForDuration(start, 4), end)
})

test('supported local destinations resolve locally without network and never leak Goa to unsupported cities', () => {
  const goa = getCachedOrLocalDestinationMedia('Goa, India')
  assert.equal(goa.sourceType, 'local')
  assert.equal(goa.image, '/images/dest-goa.jpg')

  const kashmir = getCachedOrLocalDestinationMedia('Kashmir')
  assert.equal(kashmir.sourceType, 'local')
  assert.equal(kashmir.image, '/images/dest-kashmir.jpg')

  assert.equal(findSupportedDestination('', 'New Delhi'), null)
  assert.equal(getCachedOrLocalDestinationMedia('New Delhi'), null)
  assert.equal(getCachedOrLocalDestinationMedia('London'), null)
  assert.equal(getCachedOrLocalDestinationMedia('Paris'), null)
  assert.equal(getCachedOrLocalDestinationMedia('Dubai'), null)
})

test('buildSimulatedAgentSteps reflects selected destination and departure without Goa leakage', () => {
  const startDate = addDaysISO(getTodayISO(), 7)
  const form = {
    departure: 'jammu',
    destination: 'new delhi',
    startDate,
    endDate: computeEndDateForDuration(startDate, 4),
    travellers: 3,
    budget: 15000,
    interests: ['Heritage Walks', 'Local Culinary'],
    accommodation: 'Boutique Stay',
    transport: 'Direct Flight',
  }

  const prompt = buildPromptFromParams(form)
  assert.match(prompt, /4-day trip to New Delhi from Jammu/i)
  assert.match(prompt, /3 adults/i)
  assert.match(prompt, /₹15,000/)

  const steps = buildSimulatedAgentSteps({
    form,
    isSimulating: false,
    activeStepIndex: -1,
    hasCompletedSimulation: true,
  })
  assert.equal(steps.length, 4)
  for (const step of steps) {
    assert.doesNotMatch(step.description, /Goa|Fontainhas|Agonda/i)
  }
  assert.match(steps[0].description, /New Delhi/)
  assert.match(steps[2].description, new RegExp(formatINR(15000)))
  assert.match(steps[3].description, /Jammu/)
})

test('fetchDestinationMedia retrieves relevant Wikimedia photos using mocked API response', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () =>
    new Response(
      JSON.stringify({
        query: {
          pages: {
            1: {
              title: 'London',
              pageimage: 'London_skyline.jpg',
              fullurl: 'https://en.wikipedia.org/wiki/London',
              thumbnail: {
                source: 'https://upload.wikimedia.org/london-thumb.jpg',
                width: 1280,
                height: 720,
              },
            },
          },
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )

  try {
    const media = await fetchDestinationMedia('London')
    assert.equal(media.status, 'ready')
    assert.equal(media.sourceType, 'wikimedia')
    assert.ok(media.image.startsWith('https://'))
    assert.ok(media.attribution?.license)
    assert.doesNotMatch(media.image, /\.svg(\?|$)/i)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('fetchDestinationMedia falls back gracefully when Wikimedia image is unavailable', async () => {
  const originalFetch = globalThis.fetch
  globalThis.fetch = async () =>
    new Response(JSON.stringify({ query: { pages: {} } }), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    })

  try {
    const media = await fetchDestinationMedia('UnmappedTestCity999')
    assert.equal(media.status, 'placeholder')
  } finally {
    globalThis.fetch = originalFetch
  }
})

test(
  'fetchDestinationMedia live Wikimedia smoke test',
  { skip: process.env.RUN_LIVE_WIKIMEDIA_SMOKE !== 'true' },
  async () => {
    const media = await fetchDestinationMedia('Paris')
    assert.equal(media.status, 'ready')
    assert.equal(media.sourceType, 'wikimedia')
    assert.ok(media.image.startsWith('https://'))
  },
)

test('buildPlannerWorkflowSteps reflects real backend stages without claiming live weather', () => {
  const startDate = addDaysISO(getTodayISO(), 7)
  const endDate = addDaysISO(startDate, 3)
  const form = {
    departure: 'Jammu',
    destination: 'New Delhi',
    startDate,
    endDate,
    travellers: 2,
    budget: 15000,
    interests: ['Heritage Walks'],
    accommodation: 'Boutique Stay',
    transport: 'Scenic Rail',
  }

  const steps = buildPlannerWorkflowSteps({
    form,
    stage: 'success',
    estimatedTotalINR: 13800,
  })
  assert.equal(steps.length, 4)
  assert.equal(steps[1].status, 'Est. ₹13,800')
  assert.equal(steps[2].status, 'Generated')
  assert.equal(steps[3].status, 'Not Connected')
})

test('generateTripItinerary handles mocked success and backend error responses', async () => {
  const originalFetch = globalThis.fetch
  try {
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          itinerary: {
            tripTitle: '3-Day New Delhi Escape',
            durationDays: 3,
            estimatedTotalINR: 13800,
            days: [],
          },
          meta: { model: 'gemini-3.8-flash', isEstimateOnly: true },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )

    const ok = await generateTripItinerary({ destination: 'New Delhi' })
    assert.equal(ok.itinerary.tripTitle, '3-Day New Delhi Escape')
    assert.equal(ok.meta.model, 'gemini-3.8-flash')

    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          error: {
            code: 'GEMINI_NOT_CONFIGURED',
            message: 'Gemini API key is not configured.',
          },
        }),
        { status: 503, headers: { 'Content-Type': 'application/json' } },
      )

    await assert.rejects(
      () => generateTripItinerary({ destination: 'New Delhi' }),
      (err) =>
        err instanceof TripApiError &&
        err.status === 503 &&
        err.code === 'GEMINI_NOT_CONFIGURED',
    )
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('geocodeDestination resolves coordinates and handles empty results', async () => {
  const originalFetch = globalThis.fetch
  try {
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          results: [
            {
              name: 'Paris',
              admin1: 'Texas',
              country: 'United States',
              country_code: 'US',
              latitude: 33.66,
              longitude: -95.55,
              population: 25000,
              timezone: 'America/Chicago',
            },
            {
              name: 'Paris',
              admin1: 'Île-de-France',
              country: 'France',
              country_code: 'FR',
              latitude: 48.8566,
              longitude: 2.3522,
              population: 2148000,
              timezone: 'Europe/Paris',
            },
          ],
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )

    const paris = await geocodeDestination('Paris, France')
    assert.equal(paris.status, 'found')
    assert.equal(paris.country, 'France')
    assert.equal(paris.latitude, 48.8566)

    globalThis.fetch = async () =>
      new Response(JSON.stringify({ results: [] }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })

    const missing = await geocodeDestination('NoSuchCityXYZ123')
    assert.equal(missing.status, 'not_found')
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('geocodeActivityLocation rejects out-of-bounds coordinates and resolves nearby pins', async () => {
  const originalFetch = globalThis.fetch
  const delhiCtx = {
    name: 'New Delhi',
    country: 'India',
    latitude: 28.6139,
    longitude: 77.209,
  }
  try {
    // Nearby valid coordinate (~5 km)
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify([
          { lat: '28.6507', lon: '77.2334', display_name: 'Jama Masjid, Delhi' },
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )

    const okPin = await geocodeActivityLocation('Jama Masjid', delhiCtx)
    assert.equal(okPin.status, 'found')
    assert.equal(okPin.latitude, 28.6507)

    // Unrelated far coordinate (London) -> must be marked unresolved
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify([
          { lat: '51.5074', lon: '-0.1278', display_name: 'London, UK' },
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )

    const badPin = await geocodeActivityLocation('Fake Far Spot', delhiCtx)
    assert.equal(badPin.status, 'unresolved')
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('weatherService normalizes Open-Meteo data and detects out-of-range travel dates', async () => {
  const originalFetch = globalThis.fetch
  try {
    assert.equal(describeWmoCode(0).label, 'Clear sky')
    assert.equal(describeWmoCode(63).icon, 'cloud-rain')

    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          timezone: 'Asia/Kolkata',
          current: {
            temperature_2m: 22.4,
            apparent_temperature: 21.8,
            weather_code: 1,
            wind_speed_10m: 9.4,
          },
          daily: {
            time: ['2026-12-12', '2026-12-13', '2026-12-14'],
            weather_code: [0, 2, 61],
            temperature_2m_max: [24.2, 23.1, 20.5],
            temperature_2m_min: [11.4, 10.9, 10.2],
            precipitation_probability_max: [5, 15, 70],
          },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )

    const weather = await fetchDestinationWeather(28.6139, 77.209)
    assert.equal(weather.provider, 'Open-Meteo')
    assert.equal(weather.current.temperature, 22)
    assert.equal(weather.daily.length, 3)

    const inRange = matchTravelDateForecasts(weather, '2026-12-12', '2026-12-13')
    assert.equal(inRange.coverage, 'full')
    assert.equal(inRange.matchedDays.length, 2)

    const outOfRange = matchTravelDateForecasts(weather, '2027-04-01', '2027-04-04')
    assert.equal(outOfRange.coverage, 'out_of_range')
    assert.equal(outOfRange.matchedDays.length, 0)
    assert.match(outOfRange.message, /outside Open-Meteo's 16-day forecast window/i)
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('Goa, India resolves to Panaji, India (never Genoa, Italy) and enforces country validation', async () => {
  const originalFetch = globalThis.fetch
  try {
    // Mock Open-Meteo returning Genoa, Italy and Nominatim returning Panaji, Goa, India
    globalThis.fetch = async (url) => {
      if (String(url).includes('geocoding-api.open-meteo.com')) {
        return new Response(
          JSON.stringify({
            results: [
              {
                name: 'Genoa',
                admin1: 'Liguria',
                country: 'Italy',
                country_code: 'IT',
                latitude: 44.4056,
                longitude: 8.9463,
                population: 580097,
              },
              {
                name: 'Panaji Muwara',
                admin1: 'Gujarat',
                country: 'India',
                country_code: 'IN',
                latitude: 23.0,
                longitude: 70.0,
                population: 1000,
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }
      // Nominatim fallback
      return new Response(
        JSON.stringify([
          {
            lat: '15.4989',
            lon: '73.8278',
            address: {
              city: 'Panaji',
              state: 'Goa',
              country: 'India',
              country_code: 'in',
            },
          },
        ]),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }

    const goa = await geocodeDestination('Goa, India')
    assert.equal(goa.status, 'found')
    assert.equal(goa.countryCode, 'IN')
    assert.equal(goa.name, 'Panaji')
    assert.equal(goa.isRepresentative, true)
    assert.notEqual(goa.country, 'Italy')

    // Explicit country mismatch when Nominatim also returns empty
    globalThis.fetch = async (url) => {
      if (String(url).includes('geocoding-api.open-meteo.com')) {
        return new Response(
          JSON.stringify({
            results: [
              {
                name: 'London',
                admin1: 'England',
                country: 'United Kingdom',
                country_code: 'GB',
                latitude: 51.5074,
                longitude: -0.1278,
                population: 8982000,
              },
            ],
          }),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }
      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const mismatch = await geocodeDestination('London, India')
    assert.equal(mismatch.status, 'not_found')
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('Explore Destinations catalog supports category filtering, search, and slug lookup', () => {
  assert.ok(CURATED_DESTINATIONS.length >= 20)
  const beaches = filterCuratedDestinations({ category: 'Beaches' })
  assert.ok(beaches.some((d) => d.slug === 'goa'))
  assert.ok(beaches.every((d) => d.categories.includes('Beaches')))

  const searchParis = filterCuratedDestinations({ query: 'france' })
  assert.equal(searchParis.length, 1)
  assert.equal(searchParis[0].slug, 'paris')

  assert.equal(getDestinationBySlug('goa')?.country, 'India')
  assert.equal(getDestinationBySlug('nonexistent-slug'), null)
})

test('deriveWeatherAdvisories generates deterministic rule-based tips from Open-Meteo forecasts', () => {
  const rainyHot = deriveWeatherAdvisories([
    { precipitationProb: 75, tempMax: 35, tempMin: 24, weatherCode: 63 },
  ])
  assert.ok(rainyHot.some((a) => a.id === 'rain'))
  assert.ok(rainyHot.some((a) => a.id === 'heat'))

  const cold = deriveWeatherAdvisories([
    { precipitationProb: 10, tempMax: 12, tempMin: 4, weatherCode: 1 },
  ])
  assert.ok(cold.some((a) => a.id === 'cold'))

  assert.deepEqual(deriveWeatherAdvisories([]), [])
})

test('geocodeActivityLocation resolves combined Goa POIs via split fallback queries', async () => {
  assert.deepEqual(
    extractActivitySearchCandidates('Fontainhas & São Tomé Wards'),
    ['Fontainhas & São Tomé Wards', 'Fontainhas', 'São Tomé Wards'],
  )
  assert.deepEqual(
    extractActivitySearchCandidates('Madgaon Junction to Panaji'),
    ['Madgaon Junction to Panaji', 'Madgaon Junction', 'Panaji'],
  )

  const originalFetch = globalThis.fetch
  const seenQueries = []
  try {
    globalThis.fetch = async (url) => {
      const parsedUrl = new URL(String(url))
      const q = parsedUrl.searchParams.get('q') || ''
      seenQueries.push(q)

      if (q === 'Fontainhas, Panaji, India') {
        return new Response(
          JSON.stringify([
            {
              lat: '15.4982',
              lon: '73.8305',
              display_name: 'Fontainhas, Panaji, North Goa, Goa, India',
            },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }

      if (q === 'Madgaon Junction, Goa, India') {
        return new Response(
          JSON.stringify([
            {
              lat: '15.2686',
              lon: '73.9693',
              display_name: 'Madgaon Junction, Margao, South Goa, Goa, India',
            },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }

      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const goaContext = {
      name: 'Panaji',
      admin1: 'Goa',
      country: 'India',
      latitude: 15.4909,
      longitude: 73.8278,
    }

    const fontainhas = await geocodeActivityLocation(
      'Fontainhas & São Tomé Wards',
      goaContext,
    )
    assert.equal(fontainhas.status, 'found')
    assert.equal(fontainhas.matchedQuery, 'Fontainhas, Panaji, India')

    const madgaon = await geocodeActivityLocation(
      'Madgaon Junction to Panaji',
      goaContext,
    )
    assert.equal(madgaon.status, 'found')
    assert.equal(madgaon.matchedQuery, 'Madgaon Junction, Goa, India')
    assert.ok(seenQueries.includes('Fontainhas & São Tomé Wards, Panaji, India'))
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('generateTripItinerary aborts cleanly with REQUEST_TIMEOUT when timeoutMs elapses', async () => {
  const originalFetch = globalThis.fetch
  try {
    globalThis.fetch = (_url, { signal }) =>
      new Promise((_, reject) => {
        signal.addEventListener('abort', () => {
          const err = new Error('Aborted')
          err.name = 'AbortError'
          reject(err)
        })
      })

    await assert.rejects(
      () =>
        generateTripItinerary(
          { destination: 'Goa, India' },
          { timeoutMs: 25 },
        ),
      (err) =>
        err instanceof TripApiError &&
        err.status === 408 &&
        err.code === 'REQUEST_TIMEOUT',
    )
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('tripStorage enforces ownerUserId account isolation while preserving auth-loading and guest-to-login flows', () => {
  const originalWindow = globalThis.window
  const store = new Map()
  globalThis.window = {
    sessionStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
  }

  try {
    // 1. User A session with profileContext and savedTripId
    savePlannerSession({
      form: { destination: 'Goa, India' },
      prompt: 'Goa trip',
      ownerUserId: 'user-a',
      savedTripId: 'trip-1',
      savedSignature: 'sig-1',
      profileContext: { travelStyle: 'Luxury & Boutique', travelPace: 'Relaxed' },
    })

    // During authLoading=true, session & profileContext must be preserved
    const duringLoad = loadPlannerSessionForUser('', { authLoading: true })
    assert.equal(duringLoad?.ownerUserId, 'user-a')
    assert.equal(duringLoad?.profileContext?.travelStyle, 'Luxury & Boutique')

    // Same user after auth resolves -> preserved
    const sameUser = loadPlannerSessionForUser('user-a', { authLoading: false })
    assert.equal(sameUser?.savedTripId, 'trip-1')

    // Switching to User B -> cleared before rendering/persisting
    const otherUser = loadPlannerSessionForUser('user-b', { authLoading: false })
    assert.equal(otherUser, null)
    assert.equal(store.size, 0)

    // Sign-out clears User A session too
    savePlannerSession({
      form: { destination: 'Manali' },
      ownerUserId: 'user-a',
    })
    assert.equal(loadPlannerSessionForUser('', { authLoading: false }), null)
    assert.equal(store.size, 0)

    // 2. Guest-to-login Save Trip flow (ownerUserId: '') is preserved for signing-in user
    savePlannerSession({
      form: { destination: 'Jaipur' },
      prompt: 'Jaipur trip',
      ownerUserId: '',
    })
    assert.equal(
      isSessionOwnedBy(
        loadPlannerSessionForUser('user-a', { authLoading: false }),
        'user-a',
      ),
      true,
    )
    clearPlannerSession()
  } finally {
    globalThis.window = originalWindow
  }
})

test('AI API services attach Supabase access tokens when signed in, omit for guests, and reject 401 without guest fallback', async () => {
  const originalFetch = globalThis.fetch
  const capturedHeaders = []

  try {
    globalThis.fetch = async (_url, init) => {
      capturedHeaders.push(init.headers)
      if (init.headers.Authorization === 'Bearer expired-token') {
        return new Response(
          JSON.stringify({
            error: {
              code: 'INVALID_AUTH_TOKEN',
              message: 'Your session is invalid or expired.',
            },
          }),
          { status: 401, headers: { 'Content-Type': 'application/json' } },
        )
      }
      return new Response(JSON.stringify({ ok: true, reply: 'Hello' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    // 1. Authenticated user sends Bearer token on both services
    await generateTripItinerary(
      { destination: 'Goa' },
      { getAccessToken: async () => 'valid-jwt-1' },
    )
    await sendConciergeMessage(
      { message: 'Tips?' },
      { getAccessToken: async () => 'valid-jwt-2' },
    )
    assert.equal(capturedHeaders[0].Authorization, 'Bearer valid-jwt-1')
    assert.equal(capturedHeaders[1].Authorization, 'Bearer valid-jwt-2')

    // 2. Guest omits Authorization header completely
    await generateTripItinerary(
      { destination: 'Goa' },
      { getAccessToken: async () => '' },
    )
    await sendConciergeMessage(
      { message: 'Tips?' },
      { getAccessToken: async () => '' },
    )
    assert.equal(capturedHeaders[2].Authorization, undefined)
    assert.equal(capturedHeaders[3].Authorization, undefined)

    // 3. Invalid/expired token 401 is propagated without retrying as guest
    const callsBefore = capturedHeaders.length
    await assert.rejects(
      () =>
        sendConciergeMessage(
          { message: 'Tips?' },
          { getAccessToken: async () => 'expired-token' },
        ),
      (err) =>
        err instanceof TripApiError &&
        err.status === 401 &&
        err.code === 'INVALID_AUTH_TOKEN',
    )
    assert.equal(capturedHeaders.length, callsBefore + 1)

    // 4. Null/missing Supabase client returns empty token safely
    assert.equal(await getOptionalAccessToken(null), '')
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('geocodeActivityLocation resolves comma-scoped and Panaji/Panjim alias queries such as Panaji Municipal Market, Goa', async () => {
  const candidates = extractActivitySearchCandidates('Panaji Municipal Market, Goa')
  assert.ok(candidates.includes('Panaji Municipal Market'))

  const originalFetch = globalThis.fetch
  const seenQueries = []
  try {
    globalThis.fetch = async (url) => {
      const q = new URL(String(url)).searchParams.get('q') || ''
      seenQueries.push(q)

      if (q === 'Panjim Municipal Market, Panaji, India') {
        return new Response(
          JSON.stringify([
            {
              lat: '15.4959',
              lon: '73.8222',
              display_name: 'Panjim Municipal Market, Panaji, Goa, India',
            },
          ]),
          { status: 200, headers: { 'Content-Type': 'application/json' } },
        )
      }

      return new Response(JSON.stringify([]), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    }

    const goaContext = {
      name: 'Panaji',
      admin1: 'Goa',
      country: 'India',
      latitude: 15.4909,
      longitude: 73.8278,
    }

    const market = await geocodeActivityLocation(
      'Panaji Municipal Market, Goa',
      goaContext,
      { forceRefresh: true },
    )
    assert.equal(market.status, 'found')
    assert.equal(market.matchedQuery, 'Panjim Municipal Market, Panaji, India')
    assert.ok(seenQueries.includes('Panaji Municipal Market, Panaji, India'))
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('transportOptions computes sorted budget-to-premium fare cards, adapts to distance/travellers/vehicle count, and builds route keys', () => {
  assert.equal(getDefaultTransportTab('Direct Flight · Standard Economy'), 'Flight')
  assert.equal(getDefaultTransportTab('Private Cab · Sedan'), 'Cab')
  assert.equal(getDefaultTransportTab('Bus'), 'Bus')
  assert.equal(getDefaultTransportTab('AI Recommended'), 'Train')

  const distKm = estimateRouteDistanceKm({
    departure: 'Mumbai',
    destination: 'Goa, India',
    departureCoords: { latitude: 19.076, longitude: 72.8777 },
    destinationCoords: { latitude: 15.4909, longitude: 73.8278 },
  })
  assert.ok(distKm > 400 && distKm < 700)

  const trainCards = buildTransportFareCards({
    tabId: 'Train',
    distanceKm: distKm,
    travellers: 3,
    roundTrip: true,
  })
  assert.equal(trainCards[0].tier, 'Budget')
  assert.equal(trainCards[trainCards.length - 1].tier, 'Premium')
  assert.ok(trainCards[0].unitMin < trainCards[trainCards.length - 1].unitMin)
  assert.equal(trainCards[0].pricingBasis, 'per_person')
  assert.equal(trainCards[0].totalMin, trainCards[0].unitMin * 3)

  // Cab pricing scales per vehicle when travellers exceed 4 seats
  const cabCards = buildTransportFareCards({
    tabId: 'Cab',
    distanceKm: distKm,
    travellers: 5,
    roundTrip: true,
  })
  const sedan = cabCards.find((c) => c.id === 'cab-sedan')
  const suv = cabCards.find((c) => c.id === 'cab-suv')
  assert.equal(sedan.vehiclesNeeded, 2)
  assert.equal(sedan.totalMin, sedan.unitMin * 2)
  assert.equal(suv.vehiclesNeeded, 1)
  assert.equal(suv.totalMin, suv.unitMin)

  // Route keys differ when departure or destination changes
  assert.notEqual(
    buildTransportRouteKey('Mumbai', 'Goa, India'),
    buildTransportRouteKey('New Delhi', 'Goa, India'),
  )
})

test('stayOptions builds Hostel-to-Resort cards adjusted by destination, nights, and travellers', () => {
  assert.ok(getDestinationStayMultiplier('Zurich, Switzerland', 'CH') > getDestinationStayMultiplier('Jaipur, India', 'IN'))

  const goaStays = buildStayFareCards({
    destination: 'Goa, India',
    countryCode: 'IN',
    nights: 4,
    travellers: 3,
  })
  assert.deepEqual(
    goaStays.map((s) => s.name),
    ['Hostel', 'Budget Hotel', 'Boutique Hotel', 'Premium Hotel', 'Resort'],
  )
  const hostel = goaStays[0]
  const budgetHotel = goaStays[1]
  const resort = goaStays[4]

  // Hostel scales per bed (3 travellers => 3 beds), Budget Hotel per room (3 travellers => 2 rooms)
  assert.equal(hostel.unitsNeeded, 3)
  assert.equal(hostel.totalMin, hostel.unitNightMin * 3 * 4)
  assert.equal(budgetHotel.unitsNeeded, 2)
  assert.equal(budgetHotel.totalMin, budgetHotel.unitNightMin * 2 * 4)
  assert.ok(budgetHotel.unitNightMin < resort.unitNightMin)
})

test('exploreFoodOptions builds destination-specific attractions, budget-to-premium food cards, and resets stale destination keys', () => {
  const goaAttractions = buildExploreAttractionCards({
    destination: 'Goa, India',
    countryCode: 'IN',
    travellers: 3,
  })
  assert.ok(goaAttractions.some((a) => a.title.includes('Fontainhas')))
  const spiceCard = goaAttractions.find((a) => a.id === 'goa-spice')
  assert.equal(spiceCard.totalMin, spiceCard.unitMin * 3)

  const genericAttractions = buildExploreAttractionCards({
    destination: 'Reykjavik, Iceland',
    countryCode: 'IS',
    travellers: 2,
  })
  assert.ok(genericAttractions[0].title.includes('Reykjavik'))

  const foodCards = buildFoodPreferenceCards({
    destination: 'Goa, India',
    countryCode: 'IN',
    days: 4,
    travellers: 2,
  })
  assert.equal(foodCards[0].tier, 'Budget')
  assert.equal(foodCards[foodCards.length - 1].tier, 'Premium')
  assert.equal(foodCards[0].totalMin, foodCards[0].perPersonDayMin * 4 * 2)

  assert.notEqual(
    buildDestinationChoiceKey('Goa, India'),
    buildDestinationChoiceKey('Manali, Himachal Pradesh'),
  )
  assert.deepEqual(
    buildInterestsFromExploreFood({
      attractions: ['Fontainhas Heritage Quarter', 'Aguada Fort & Headland'],
      foodPreferences: ['Local Eateries & Cafes'],
    }),
    ['Fontainhas Heritage Quarter', 'Aguada Fort & Headland', 'Local Eateries & Cafes'],
  )
})

test('liveBudgetEstimator connects Transport, Stays, Attractions, and blended Food without double-counting and expands slider limits', () => {
  const oneFood = computeLivePlannerBudget({
    form: {
      destination: 'Goa, India',
      travellers: 2,
      budget: 15000,
      originalTargetBudget: 15000,
      accommodation: 'Budget Hotel',
      transport: 'Train',
      selectedExploreChoices: {
        destinationKey: 'goa, india',
        attractions: ['Fontainhas Heritage Quarter'],
        foodPreferences: ['Street Food & Local Stalls'],
      },
      interests: ['Fontainhas Heritage Quarter', 'Street Food & Local Stalls'],
    },
    routeDistanceKm: 550,
    destinationCountryCode: 'IN',
    days: 3,
    nights: 2,
  })

  const twoFoods = computeLivePlannerBudget({
    form: {
      destination: 'Goa, India',
      travellers: 2,
      budget: 15000,
      originalTargetBudget: 15000,
      accommodation: 'Budget Hotel',
      transport: 'Train',
      selectedExploreChoices: {
        destinationKey: 'goa, india',
        attractions: ['Fontainhas Heritage Quarter'],
        foodPreferences: ['Street Food & Local Stalls', 'Chef & Fine Dining'],
      },
      interests: ['Fontainhas Heritage Quarter', 'Street Food & Local Stalls', 'Chef & Fine Dining'],
    },
    routeDistanceKm: 550,
    destinationCountryCode: 'IN',
    days: 3,
    nights: 2,
  })

  const foodOne = oneFood.categories.find((c) => c.key === 'food')
  const foodTwo = twoFoods.categories.find((c) => c.key === 'food')
  assert.ok(foodTwo.midINR > foodOne.midINR)
  assert.match(foodTwo.detail, /blended/)
  // Blended average must be strictly less than sum of full-day totals
  assert.ok(foodTwo.midINR < foodOne.midINR + 40000)

  // Luxury group trip expands sliderMax beyond 150000
  const luxury = computeLivePlannerBudget({
    form: {
      destination: 'Zurich, Switzerland',
      travellers: 6,
      budget: 50000,
      originalTargetBudget: 50000,
      accommodation: 'Resort',
      transport: 'Direct Flight',
      selectedTransportOption: { id: 'flight-biz', tabId: 'Flight' },
    },
    routeDistanceKm: 6500,
    destinationCountryCode: 'CH',
    days: 6,
    nights: 5,
  })
  assert.ok(luxury.estimatedTotalINR > 150000)
  assert.ok(luxury.sliderMax >= Math.min(1000000, luxury.estimatedTotalINR))
  assert.ok(luxury.targetDiffINR > 0)
})

