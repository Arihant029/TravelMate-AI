import { AppError } from '../middleware/errorHandler.js'

const ROUTEANYDAY_MCP_URL = 'https://routeanyday.com/mcp'
const DEFAULT_TIMEOUT_MS = 15000
const FLIGHT_CACHE_TTL_MS = 10 * 60 * 1000
const HOTEL_CACHE_TTL_MS = 15 * 60 * 1000
const MAX_CACHE_ENTRIES = 100
const DEFAULT_DAILY_QUOTA = 25

const responseCache = new Map()
const inFlightRequests = new Map()
let dailyQuotaState = {
  dateKey: getUtcDateKey(),
  count: 0,
}

function getUtcDateKey() {
  return new Date().toISOString().slice(0, 10)
}

function getDailyQuotaLimit() {
  const raw = Number(process.env.ROUTEANYDAY_DAILY_QUOTA)
  return Number.isInteger(raw) && raw > 0 ? raw : DEFAULT_DAILY_QUOTA
}

function consumeDailyQuota() {
  const today = getUtcDateKey()
  if (dailyQuotaState.dateKey !== today) {
    dailyQuotaState = { dateKey: today, count: 0 }
  }
  const limit = getDailyQuotaLimit()
  if (dailyQuotaState.count >= limit) {
    throw new AppError(
      429,
      'LIVE_PROVIDER_QUOTA_EXHAUSTED',
      'Daily live travel search quota exhausted. Please try again tomorrow or use estimated options.',
    )
  }
  dailyQuotaState.count += 1
}

export function clearLiveTravelCache() {
  responseCache.clear()
  inFlightRequests.clear()
  dailyQuotaState = { dateKey: getUtcDateKey(), count: 0 }
}

function sanitizeBookingUrl(url) {
  if (typeof url !== 'string' || !url.trim()) return ''
  try {
    const parsed = new URL(url.trim())
    if (parsed.protocol !== 'https:') return ''
    return parsed.toString()
  } catch {
    return ''
  }
}

function readCache(key) {
  const entry = responseCache.get(key)
  if (!entry) return null
  if (Date.now() > entry.expiresAt) {
    responseCache.delete(key)
    return null
  }
  return entry.data
}

function writeCache(key, data, ttlMs) {
  if (responseCache.size >= MAX_CACHE_ENTRIES) {
    const oldestKey = responseCache.keys().next().value
    if (oldestKey) responseCache.delete(oldestKey)
  }
  responseCache.set(key, {
    data,
    expiresAt: Date.now() + ttlMs,
  })
}

function toPositiveNumber(value) {
  const num = Number(value)
  return Number.isFinite(num) && num >= 0 ? Math.round(num) : null
}

function normalizeFlightOffer(raw, idx) {
  const legs = Array.isArray(raw.legs)
    ? raw.legs.map((leg) => ({
        from: String(leg.from || ''),
        to: String(leg.to || ''),
        departure: String(leg.departure || ''),
        arrival: String(leg.arrival || ''),
        airline: String(leg.airline || ''),
        flightNumber: String(leg.flight_number || leg.flightNumber || ''),
        durationMinutes: toPositiveNumber(leg.duration_minutes) ?? 0,
      }))
    : []

  const priceINR =
    toPositiveNumber(raw.price_inr) ??
    toPositiveNumber(raw.price?.amount) ??
    toPositiveNumber(raw.price) ??
    toPositiveNumber(raw.total_price)

  return {
    id: String(raw.offer_id || raw.id || `flight-${idx}`),
    airlines: Array.isArray(raw.airlines)
      ? raw.airlines.map(String)
      : legs.map((l) => l.airline).filter(Boolean),
    cabin: String(raw.cabin || 'economy'),
    durationMinutes: toPositiveNumber(raw.duration_minutes) ?? 0,
    stops: Math.max(0, Number(raw.stops ?? Math.max(0, legs.length - 1)) || 0),
    priceINR,
    currency: 'INR',
    carryOnIncluded: Boolean(raw.baggage?.carry_on_included),
    bookingUrl: sanitizeBookingUrl(raw.booking_url),
    legs,
  }
}

function normalizeHotelOffer(raw, idx) {
  const totalPriceINR =
    toPositiveNumber(raw.total_price_inr) ??
    toPositiveNumber(raw.total_price) ??
    toPositiveNumber(raw.price?.total) ??
    toPositiveNumber(raw.price?.amount) ??
    toPositiveNumber(raw.price) ??
    toPositiveNumber(raw.amount)

  const pricePerNightINR =
    toPositiveNumber(raw.price_per_night_inr) ??
    toPositiveNumber(raw.price_per_night) ??
    toPositiveNumber(raw.nightly_price_inr) ??
    toPositiveNumber(raw.rate_per_night) ??
    toPositiveNumber(raw.price?.per_night)

  return {
    id: String(raw.offer_id || raw.id || `hotel-${idx}`),
    name: String(raw.name || raw.hotel_name || 'Hotel'),
    address: String(raw.address || raw.area || ''),
    stars: toPositiveNumber(raw.stars),
    rating: Number.isFinite(Number(raw.rating)) ? Number(raw.rating) : null,
    pricePerNightINR,
    totalPriceINR,
    currency: 'INR',
    freeCancellation: Boolean(raw.free_cancellation),
    imageUrl: typeof raw.image_url === 'string' ? raw.image_url : '',
    bookingUrl: sanitizeBookingUrl(raw.booking_url),
  }
}

async function callRouteAnyDayMcp(
  toolName,
  args,
  { fetchImpl = fetch, timeoutMs = DEFAULT_TIMEOUT_MS } = {},
) {
  let response
  try {
    response = await fetchImpl(ROUTEANYDAY_MCP_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json, text/event-stream',
      },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: Date.now(),
        method: 'tools/call',
        params: {
          name: toolName,
          arguments: args,
        },
      }),
      signal: AbortSignal.timeout(timeoutMs),
    })
  } catch (err) {
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') {
      throw new AppError(
        504,
        'LIVE_PROVIDER_TIMEOUT',
        'Live travel search timed out. Showing estimated options instead.',
      )
    }
    throw new AppError(
      502,
      'LIVE_PROVIDER_UNAVAILABLE',
      'Live travel provider is currently unreachable.',
    )
  }

  if (response.status === 429) {
    throw new AppError(
      429,
      'LIVE_PROVIDER_RATE_LIMIT',
      'Live travel search quota reached. Please try again later.',
    )
  }

  if (!response.ok) {
    throw new AppError(
      502,
      'LIVE_PROVIDER_ERROR',
      `Live travel provider returned HTTP ${response.status}.`,
    )
  }

  const rpc = await response.json()
  if (rpc?.error || rpc?.result?.isError) {
    const errText =
      rpc?.error?.message ||
      rpc?.result?.content?.[0]?.text ||
      'Live travel provider rejected the search query.'
    throw new AppError(502, 'LIVE_PROVIDER_ERROR', String(errText))
  }

  return rpc?.result?.structuredContent || null
}

export async function searchLiveFlights(
  params,
  { fetchImpl = fetch, timeoutMs = DEFAULT_TIMEOUT_MS, bypassFlag = false } = {},
) {
  if (!bypassFlag && process.env.ENABLE_LIVE_TRAVEL !== 'true') {
    throw new AppError(
      503,
      'LIVE_TRAVEL_DISABLED',
      'Live travel search is disabled in this environment. Using estimated options instead.',
    )
  }
  const cacheKey = `flights:${JSON.stringify(params)}`
  const cached = readCache(cacheKey)
  if (cached) {
    return {
      ...cached,
      meta: {
        ...cached.meta,
        isLive: false,
        cached: true,
      },
    }
  }

  if (inFlightRequests.has(cacheKey)) {
    return inFlightRequests.get(cacheKey)
  }

  const requestPromise = (async () => {
    consumeDailyQuota()
    const raw = await callRouteAnyDayMcp(
      'search_flights',
      {
        origin: params.origin,
        destination: params.destination,
        departure_date: params.departureDate,
        ...(params.returnDate ? { return_date: params.returnDate } : {}),
        passengers: { adults: params.adults },
        cabin: params.cabin,
        currency: 'INR',
        limit: params.limit,
      },
      { fetchImpl, timeoutMs },
    )

const METRO_AIRPORT_GROUPS = [
  ['GOI', 'GOX'],
  ['BOM', 'NMI'],
  ['DEL', 'DXN'],
  ['LHR', 'LGW', 'STN', 'LTN', 'LCY'],
  ['CDG', 'ORY', 'BVA'],
  ['JFK', 'EWR', 'LGA'],
  ['HND', 'NRT'],
  ['MXP', 'LIN', 'BGY'],
  ['FCO', 'CIA'],
]

function airportsMatch(expectedIata, actualIata) {
  const exp = String(expectedIata || '').trim().toUpperCase()
  const act = String(actualIata || '').trim().toUpperCase()
  if (!exp || !act) return true
  if (exp === act) return true
  return METRO_AIRPORT_GROUPS.some(
    (group) => group.includes(exp) && group.includes(act),
  )
}

function isFlightOfferMatchingRoute(offer, params) {
  if (!Array.isArray(offer.legs) || offer.legs.length === 0) return true
  const outbound = offer.legs[0]
  if (!airportsMatch(params.origin, outbound.from)) return false
  if (!airportsMatch(params.destination, outbound.to)) return false
  if (params.returnDate && offer.legs.length > 1) {
    const ret = offer.legs[offer.legs.length - 1]
    if (!airportsMatch(params.destination, ret.from)) return false
    if (!airportsMatch(params.origin, ret.to)) return false
  }
  return true
}

    const results = (Array.isArray(raw?.results) ? raw.results : [])
      .map(normalizeFlightOffer)
      .filter((offer) => isFlightOfferMatchingRoute(offer, params))
    const upstreamCached = Boolean(raw?.freshness?.cached)

    const payload = {
      results,
      count: results.length,
      currency: 'INR',
      meta: {
        provider: 'routeanyday',
        isLive: !upstreamCached,
        cached: upstreamCached,
        observedAt: raw?.freshness?.observed_at || new Date().toISOString(),
        ttlSeconds: Number(raw?.freshness?.ttl_seconds) || 1800,
      },
    }

    writeCache(cacheKey, payload, FLIGHT_CACHE_TTL_MS)
    return payload
  })().finally(() => {
    inFlightRequests.delete(cacheKey)
  })

  inFlightRequests.set(cacheKey, requestPromise)
  return requestPromise
}

export async function searchLiveHotels(
  params,
  { fetchImpl = fetch, timeoutMs = DEFAULT_TIMEOUT_MS, bypassFlag = false } = {},
) {
  if (!bypassFlag && process.env.ENABLE_LIVE_TRAVEL !== 'true') {
    throw new AppError(
      503,
      'LIVE_TRAVEL_DISABLED',
      'Live travel search is disabled in this environment. Using estimated options instead.',
    )
  }
  const cacheKey = `hotels:${JSON.stringify(params)}`
  const cached = readCache(cacheKey)
  if (cached) {
    return {
      ...cached,
      meta: {
        ...cached.meta,
        isLive: false,
        cached: true,
      },
    }
  }

  if (inFlightRequests.has(cacheKey)) {
    return inFlightRequests.get(cacheKey)
  }

  const requestPromise = (async () => {
    consumeDailyQuota()
    const raw = await callRouteAnyDayMcp(
      'search_hotels',
      {
        location: params.location,
        check_in: params.checkIn,
        check_out: params.checkOut,
        guests: { adults: params.guests },
        currency: 'INR',
        limit: params.limit,
        ...(params.freeCancellation ? { free_cancellation: true } : {}),
      },
      { fetchImpl, timeoutMs },
    )

    const results = Array.isArray(raw?.results)
      ? raw.results.map(normalizeHotelOffer)
      : []
    const upstreamCached = Boolean(raw?.freshness?.cached)

    const payload = {
      results,
      count: results.length,
      currency: 'INR',
      meta: {
        provider: 'routeanyday',
        isLive: !upstreamCached,
        cached: upstreamCached,
        observedAt: raw?.freshness?.observed_at || new Date().toISOString(),
        ttlSeconds: Number(raw?.freshness?.ttl_seconds) || 3600,
      },
    }

    writeCache(cacheKey, payload, HOTEL_CACHE_TTL_MS)
    return payload
  })().finally(() => {
    inFlightRequests.delete(cacheKey)
  })

  inFlightRequests.set(cacheKey, requestPromise)
  return requestPromise
}
