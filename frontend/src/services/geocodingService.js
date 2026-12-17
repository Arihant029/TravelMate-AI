/**
 * Reusable destination & activity geocoding service.
 * - Destination geocoding: Open-Meteo Geocoding API with strict country/name
 *   matching, regional representative-city resolution, and policy-compliant
 *   Nominatim fallback when Open-Meteo lacks a state/town entry (e.g. Panaji, Goa).
 * - Activity POI geocoding: OpenStreetMap Nominatim with 1.1s rate-limiting,
 *   city/country context, distance sanity check, and sessionStorage caching.
 * Never fabricates coordinates.
 */

const DEST_CACHE_PREFIX = 'tm_geo_dest_v2:'
const POI_CACHE_PREFIX = 'tm_geo_poi_v5:'

const destMemoryCache = new Map()
const poiMemoryCache = new Map()

let lastNominatimCallMs = 0

const COUNTRY_NAME_TO_CODE = {
  india: 'IN',
  in: 'IN',
  italy: 'IT',
  it: 'IT',
  france: 'FR',
  fr: 'FR',
  uk: 'GB',
  'united kingdom': 'GB',
  britain: 'GB',
  england: 'GB',
  gb: 'GB',
  usa: 'US',
  'united states': 'US',
  'united states of america': 'US',
  us: 'US',
  uae: 'AE',
  'united arab emirates': 'AE',
  ae: 'AE',
  japan: 'JP',
  jp: 'JP',
  switzerland: 'CH',
  ch: 'CH',
  indonesia: 'ID',
  id: 'ID',
  thailand: 'TH',
  th: 'TH',
  vietnam: 'VN',
  vn: 'VN',
  singapore: 'SG',
  sg: 'SG',
  maldives: 'MV',
  mv: 'MV',
  iceland: 'IS',
  is: 'IS',
  spain: 'ES',
  germany: 'DE',
  australia: 'AU',
  canada: 'CA',
  nepal: 'NP',
  'sri lanka': 'LK',
}

/**
 * Representative cities for regional/state/island/country-level destinations
 * so weather & map coordinates resolve accurately without falling back to
 * unrelated fuzzy matches (e.g. "Goa" -> "Genoa, Italy").
 */
const REGIONAL_REPRESENTATIVES = {
  goa: {
    query: 'Panjim, Goa, India',
    countryCode: 'IN',
    regionLabel: 'Goa, India',
    representativeLabel: 'Panaji (Panjim), India',
  },
  bali: {
    query: 'Denpasar, Indonesia',
    countryCode: 'ID',
    regionLabel: 'Bali, Indonesia',
    representativeLabel: 'Denpasar, Indonesia',
  },
  kashmir: {
    query: 'Srinagar, India',
    countryCode: 'IN',
    regionLabel: 'Kashmir, India',
    representativeLabel: 'Srinagar, India',
  },
  'jammu and kashmir': {
    query: 'Srinagar, India',
    countryCode: 'IN',
    regionLabel: 'Jammu & Kashmir, India',
    representativeLabel: 'Srinagar, India',
  },
  ladakh: {
    query: 'Leh, India',
    countryCode: 'IN',
    regionLabel: 'Ladakh, India',
    representativeLabel: 'Leh, India',
  },
  kerala: {
    query: 'Kochi, India',
    countryCode: 'IN',
    regionLabel: 'Kerala, India',
    representativeLabel: 'Kochi, India',
  },
  switzerland: {
    query: 'Zurich, Switzerland',
    countryCode: 'CH',
    regionLabel: 'Switzerland',
    representativeLabel: 'Zurich, Switzerland',
  },
  japan: {
    query: 'Tokyo, Japan',
    countryCode: 'JP',
    regionLabel: 'Japan',
    representativeLabel: 'Tokyo, Japan',
  },
  thailand: {
    query: 'Bangkok, Thailand',
    countryCode: 'TH',
    regionLabel: 'Thailand',
    representativeLabel: 'Bangkok, Thailand',
  },
  vietnam: {
    query: 'Hanoi, Vietnam',
    countryCode: 'VN',
    regionLabel: 'Vietnam',
    representativeLabel: 'Hanoi, Vietnam',
  },
  italy: {
    query: 'Rome, Italy',
    countryCode: 'IT',
    regionLabel: 'Italy',
    representativeLabel: 'Rome, Italy',
  },
  iceland: {
    query: 'Reykjavik, Iceland',
    countryCode: 'IS',
    regionLabel: 'Iceland',
    representativeLabel: 'Reykjavik, Iceland',
  },
  maldives: {
    query: 'Male, Maldives',
    countryCode: 'MV',
    regionLabel: 'Maldives',
    representativeLabel: 'Male, Maldives',
  },
}

function normalizeText(value) {
  return String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
}

function readCache(prefix, key, memoryMap) {
  if (memoryMap.has(key)) return memoryMap.get(key)
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return null
    const raw = window.sessionStorage.getItem(`${prefix}${key}`)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    memoryMap.set(key, parsed)
    return parsed
  } catch {
    return null
  }
}

function writeCache(prefix, key, value, memoryMap) {
  memoryMap.set(key, value)
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return
    window.sessionStorage.setItem(`${prefix}${key}`, JSON.stringify(value))
  } catch {
    // Ignore storage quota / private mode errors
  }
}

export function haversineKm(lat1, lon1, lat2, lon2) {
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
 * Parses a destination query into primary name, region hints, and normalized ISO country code.
 */
export function parseDestinationQuery(rawQuery) {
  const parts = String(rawQuery || '')
    .split(',')
    .map((p) => p.trim())
    .filter(Boolean)

  const primaryName = parts[0] || ''
  const trailingParts = parts.slice(1)

  let expectedCountryCode = ''
  let expectedCountryName = ''
  const regionHints = []

  for (const part of trailingParts) {
    const norm = normalizeText(part)
    if (COUNTRY_NAME_TO_CODE[norm]) {
      expectedCountryCode = COUNTRY_NAME_TO_CODE[norm]
      expectedCountryName = part
    } else {
      regionHints.push(part)
    }
  }

  return {
    raw: String(rawQuery || '').trim(),
    primaryName,
    regionHints,
    expectedCountryCode,
    expectedCountryName,
  }
}

function candidateMatchesCountry(candidate, parsed) {
  if (!parsed.expectedCountryCode && !parsed.expectedCountryName) return true
  const candCode = String(candidate.country_code || '').toUpperCase()
  const candCountry = normalizeText(candidate.country || '')
  if (parsed.expectedCountryCode && candCode === parsed.expectedCountryCode) {
    return true
  }
  if (parsed.expectedCountryName && candCountry === normalizeText(parsed.expectedCountryName)) {
    return true
  }
  return false
}

function scoreDestinationCandidate(candidate, parsed) {
  const targetNorm = normalizeText(parsed.primaryName)
  const candNameNorm = normalizeText(candidate.name || '')
  const candAdminNorm = normalizeText(candidate.admin1 || '')

  // Reject fuzzy mismatches when name does not match or contain the target cleanly
  const isExactName = candNameNorm === targetNorm
  const isPrefixName = candNameNorm.startsWith(targetNorm)
  const isAdminMatch = candAdminNorm === targetNorm

  if (!isExactName && !isPrefixName && !isAdminMatch) {
    return -1
  }

  const haystack = normalizeText(
    `${candidate.name || ''} ${candidate.admin1 || ''} ${candidate.country || ''}`,
  )

  // If explicit region/state hints were provided (e.g. "Panaji, Goa, India"),
  // reject candidates from a completely different state/region (e.g. Gujarat)
  let regionScore = 0
  if (parsed.regionHints.length > 0) {
    const matchedHint = parsed.regionHints.some(
      (hint) => hint && haystack.includes(normalizeText(hint)),
    )
    if (!matchedHint) {
      return -1
    }
    regionScore = 50
  }

  let score = Number(candidate.population || 0) / 1_000_000 + regionScore
  if (isExactName) score += 200
  else if (isPrefixName) score += 80
  else if (isAdminMatch) score += 60

  return score
}

async function waitNominatimRateLimit(signal) {
  const elapsed = Date.now() - lastNominatimCallMs
  if (elapsed < 1100) {
    await new Promise((resolve) => {
      const t = setTimeout(resolve, 1100 - elapsed)
      if (signal) {
        signal.addEventListener('abort', () => { clearTimeout(t); resolve() }, { once: true })
      }
    })
  }
  if (signal?.aborted) {
    const err = new Error('Aborted')
    err.name = 'AbortError'
    throw err
  }
  lastNominatimCallMs = Date.now()
}

async function geocodeViaNominatimFallback(query, parsed, signal) {
  await waitNominatimRateLimit(signal)

  const ccParam = parsed.expectedCountryCode
    ? `&countrycodes=${parsed.expectedCountryCode.toLowerCase()}`
    : ''
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&q=${encodeURIComponent(
    query,
  )}${ccParam}&limit=3`

  const res = await fetch(url, {
    signal,
    headers: { Accept: 'application/json' },
  })
  if (!res.ok) return null

  const hits = await res.json()
  if (!Array.isArray(hits) || hits.length === 0) return null

  for (const hit of hits) {
    const lat = Number(hit.lat)
    const lon = Number(hit.lon)
    if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue

    const addr = hit.address || {}
    const hitCode = String(addr.country_code || '').toUpperCase()
    if (parsed.expectedCountryCode && hitCode && hitCode !== parsed.expectedCountryCode) {
      continue
    }

    const name =
      addr.city ||
      addr.town ||
      addr.state_district ||
      addr.state ||
      parsed.primaryName
    const admin1 = addr.state || ''
    const country = addr.country || parsed.expectedCountryName || ''

    return {
      status: 'found',
      name,
      admin1,
      country,
      countryCode: hitCode || parsed.expectedCountryCode || '',
      latitude: lat,
      longitude: lon,
      timezone: 'auto',
      displayName: [name, admin1, country].filter(Boolean).join(', '),
    }
  }
  return null
}

/**
 * Resolves a worldwide destination string (e.g. "Goa, India", "New Delhi", "Paris, France")
 * to verified coordinates using Open-Meteo Geocoding API with strict country matching,
 * regional representative resolution, and Nominatim fallback.
 */
export async function geocodeDestination(destinationQuery, { signal } = {}) {
  const raw = String(destinationQuery || '').trim()
  const key = normalizeText(raw)

  if (!key || key.length < 2) {
    return { status: 'not_found', query: raw }
  }

  const cached = readCache(DEST_CACHE_PREFIX, key, destMemoryCache)
  if (cached) return cached

  const initialParsed = parseDestinationQuery(raw)
  const primaryNorm = normalizeText(initialParsed.primaryName)
  const repConfig = REGIONAL_REPRESENTATIVES[primaryNorm]

  // Check if regional representative applies (matches country if specified)
  const useRepresentative =
    repConfig &&
    (!initialParsed.expectedCountryCode ||
      initialParsed.expectedCountryCode === repConfig.countryCode)

  const effectiveQuery = useRepresentative ? repConfig.query : raw
  const parsed = parseDestinationQuery(effectiveQuery)

  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(
    parsed.primaryName,
  )}&count=10&language=en&format=json`

  const res = await fetch(url, { signal })
  if (!res.ok) {
    throw new Error(`Geocoding request failed (${res.status})`)
  }
  const data = await res.json()
  const results = Array.isArray(data?.results) ? data.results : []

  const validCandidates = results
    .filter((c) => candidateMatchesCountry(c, parsed))
    .map((c) => ({ candidate: c, score: scoreDestinationCandidate(c, parsed) }))
    .filter((item) => item.score >= 0)
    .sort((a, b) => b.score - a.score)

  let resolved = null

  if (validCandidates.length > 0) {
    const best = validCandidates[0].candidate
    resolved = {
      status: 'found',
      query: raw,
      name: best.name,
      admin1: best.admin1 || '',
      country: best.country || '',
      countryCode: best.country_code || '',
      latitude: Number(best.latitude),
      longitude: Number(best.longitude),
      timezone: best.timezone || 'auto',
      displayName: [best.name, best.admin1, best.country]
        .filter(Boolean)
        .join(', '),
      isRepresentative: Boolean(useRepresentative),
      regionLabel: useRepresentative ? repConfig.regionLabel : '',
      representativeCity: useRepresentative ? repConfig.representativeLabel : '',
    }
  } else {
    // Policy-compliant fallback when Open-Meteo lacks a town/state entry (e.g. Panaji, Goa)
    const fallback = await geocodeViaNominatimFallback(
      effectiveQuery,
      parsed,
      signal,
    )
    if (fallback) {
      resolved = {
        ...fallback,
        query: raw,
        isRepresentative: Boolean(useRepresentative),
        regionLabel: useRepresentative ? repConfig.regionLabel : '',
        representativeCity: useRepresentative
          ? repConfig.representativeLabel
          : '',
      }
    }
  }

  if (!resolved) {
    const emptyResult = { status: 'not_found', query: raw }
    writeCache(DEST_CACHE_PREFIX, key, emptyResult, destMemoryCache)
    return emptyResult
  }

  writeCache(DEST_CACHE_PREFIX, key, resolved, destMemoryCache)
  return resolved
}

function buildActivityCacheKey(placeName, destinationContext) {
  const cleanPlace = String(placeName || '').trim()
  const cityScope = [
    destinationContext?.name || destinationContext?.displayName || '',
    destinationContext?.country || '',
  ]
    .filter(Boolean)
    .join(', ')

  return normalizeText(
    `${cleanPlace}|${cityScope}|${destinationContext?.admin1 || destinationContext?.regionLabel || ''}`,
  )
}

export function getCachedActivityLocation(placeName, destinationContext) {
  return readCache(
    POI_CACHE_PREFIX,
    buildActivityCacheKey(placeName, destinationContext),
    poiMemoryCache,
  )
}

const MAX_POI_QUERIES = 5

const REGIONAL_ALIASES = [
  ['Panaji', 'Panjim'],
  ['Madgaon', 'Margao'],
  ['Bengaluru', 'Bangalore'],
  ['Mumbai', 'Bombay'],
  ['Kolkata', 'Calcutta'],
  ['Chennai', 'Madras'],
  ['Kochi', 'Cochin'],
  ['Varanasi', 'Banaras'],
]

function expandRegionalAliases(text) {
  const clean = String(text || '').trim()
  if (!clean) return []
  const out = []
  const lower = clean.toLowerCase()
  for (const [a, b] of REGIONAL_ALIASES) {
    if (lower.includes(a.toLowerCase())) {
      out.push(clean.replace(new RegExp(`\\b${a}\\b`, 'ig'), b))
    } else if (lower.includes(b.toLowerCase())) {
      out.push(clean.replace(new RegExp(`\\b${b}\\b`, 'ig'), a))
    }
  }
  return out
}

function simplifyAttractionName(name) {
  const clean = String(name || '').trim()
  if (!clean) return ''
  return clean
    .replace(/\b(viewpoint|sunset walk|heritage walk|walking tour|tour|visit)\b/gi, '')
    .replace(/\s+/g, ' ')
    .trim()
}

export function extractActivitySearchCandidates(placeName) {
  const clean = String(placeName || '').trim()
  if (!clean) return []

  const seen = new Set()
  const candidates = []
  const add = (val) => {
    const trimmed = String(val || '').trim()
    const key = trimmed.toLowerCase()
    if (trimmed.length >= 3 && !seen.has(key)) {
      seen.add(key)
      candidates.push(trimmed)
    }
  }

  add(clean)

  const withoutParens = clean.replace(/\s*\([^)]*\)\s*/g, ' ').replace(/\s+/g, ' ').trim()
  if (withoutParens && withoutParens !== clean) {
    add(withoutParens)
  }

  // Strip trailing ", City/Region" suffix (e.g. "Panaji Municipal Market, Goa" -> "Panaji Municipal Market")
  const primaryBeforeComma = withoutParens.split(',')[0]?.trim()
  if (primaryBeforeComma && primaryBeforeComma !== withoutParens) {
    add(primaryBeforeComma)
  }

  const parts = (primaryBeforeComma || withoutParens)
    .split(/\s*(?:&|\/|\+|→|->|\band\b|\bto\b|[-–—])\s*/i)
    .map((part) => part.trim())
    .filter((part) => part.length >= 3)

  for (const part of parts) {
    add(part)
  }

  return candidates
}

function buildActivitySearchQueries(placeName, destinationContext) {
  const baseCandidates = extractActivitySearchCandidates(placeName)
  if (baseCandidates.length === 0) return []

  const candidates = [...baseCandidates]
  const seenCandidates = new Set(candidates.map((c) => c.toLowerCase()))
  const addCandidate = (val) => {
    const trimmed = String(val || '').trim()
    const key = trimmed.toLowerCase()
    if (trimmed.length >= 3 && !seenCandidates.has(key)) {
      seenCandidates.add(key)
      candidates.push(trimmed)
    }
  }

  for (const c of baseCandidates) {
    for (const alias of expandRegionalAliases(c)) {
      addCandidate(alias)
    }
    const simplified = simplifyAttractionName(c)
    if (simplified && simplified !== c) {
      addCandidate(simplified)
    }
  }

  const cityScope = [destinationContext?.name, destinationContext?.country]
    .filter(Boolean)
    .join(', ')
  const regionScope = [
    destinationContext?.admin1 || destinationContext?.regionLabel,
    destinationContext?.country,
  ]
    .filter(Boolean)
    .join(', ')
  const countryScope = String(destinationContext?.country || '').trim()

  const cityAliasScopes = expandRegionalAliases(destinationContext?.name || '').map(
    (alias) => [alias, destinationContext?.country].filter(Boolean).join(', '),
  )

  const scopes = []
  const seenScopes = new Set()
  for (const s of [cityScope, regionScope, ...cityAliasScopes, countryScope]) {
    const key = s.toLowerCase()
    if (s && !seenScopes.has(key)) {
      seenScopes.add(key)
      scopes.push(s)
    }
  }

  const queries = []
  const seenQueries = new Set()
  const addQuery = (q) => {
    const key = q.toLowerCase()
    if (!seenQueries.has(key)) {
      seenQueries.add(key)
      queries.push(q)
    }
  }

  const destNameLower = String(destinationContext?.name || '')
    .trim()
    .toLowerCase()
  const baseSplitCandidates = baseCandidates
    .slice(1)
    .filter((c) => c.toLowerCase() !== destNameLower)
  const extraVariantCandidates = candidates
    .slice(baseCandidates.length)
    .filter((c) => c.toLowerCase() !== destNameLower)

  // 1. Exact/full place name in primary city scope first
  if (scopes[0]) {
    addQuery(`${candidates[0]}, ${scopes[0]}`)
  } else {
    addQuery(candidates[0])
  }

  // 2. Direct split/comma-stripped segments across city & region scopes
  for (const scope of scopes.slice(0, 2)) {
    for (const candidate of baseSplitCandidates) {
      addQuery(`${candidate}, ${scope}`)
      if (queries.length >= MAX_POI_QUERIES) return queries
    }
  }

  // 3. Regional alias & simplified-name variants across city & region scopes
  for (const scope of scopes.slice(0, 2)) {
    for (const candidate of extraVariantCandidates) {
      addQuery(`${candidate}, ${scope}`)
      if (queries.length >= MAX_POI_QUERIES) return queries
    }
  }

  // 4. Fall back across remaining scopes for primary candidate
  for (const scope of scopes.slice(1)) {
    addQuery(`${candidates[0]}, ${scope}`)
    if (queries.length >= MAX_POI_QUERIES) return queries
  }

  return queries.slice(0, MAX_POI_QUERIES)
}

/**
 * Geocodes a specific itinerary attraction using OpenStreetMap Nominatim,
 * scoped to the destination city/region/country and distance-checked against the
 * destination center so unrelated matches are rejected.
 * Splits combined activity titles and tries bounded alias/simplified fallbacks
 * without fabricating coordinates.
 */
export async function geocodeActivityLocation(
  placeName,
  destinationContext,
  { signal, maxDistanceKm = 80, forceRefresh = false } = {},
) {
  const cleanPlace = String(placeName || '').trim()
  if (!cleanPlace || !Number.isFinite(destinationContext?.latitude) || !Number.isFinite(destinationContext?.longitude)) {
    return { status: 'unresolved', query: cleanPlace }
  }

  const cacheKey = buildActivityCacheKey(cleanPlace, destinationContext)
  if (!forceRefresh) {
    const cached = readCache(POI_CACHE_PREFIX, cacheKey, poiMemoryCache)
    if (cached) return cached
  }

  const queries = buildActivitySearchQueries(cleanPlace, destinationContext)

  const countryCode = String(destinationContext?.countryCode || '').toLowerCase()
  const countryFilter = /^[a-z]{2}$/.test(countryCode)
    ? `&countrycodes=${countryCode}`
    : ''

  for (const fullQuery of queries) {
    await waitNominatimRateLimit(signal)

    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
      fullQuery,
    )}&limit=3${countryFilter}`

    const res = await fetch(url, {
      signal,
      headers: { Accept: 'application/json' },
    })

    if (!res.ok) {
      throw new Error(`Activity geocoding failed (${res.status})`)
    }

    const hits = await res.json()
    if (!Array.isArray(hits) || hits.length === 0) {
      continue
    }

    for (const hit of hits) {
      const lat = Number(hit.lat)
      const lon = Number(hit.lon)
      if (!Number.isFinite(lat) || !Number.isFinite(lon)) continue

      const dist = haversineKm(
        destinationContext.latitude,
        destinationContext.longitude,
        lat,
        lon,
      )
      if (dist <= maxDistanceKm) {
        const found = {
          status: 'found',
          query: cleanPlace,
          matchedQuery: fullQuery,
          latitude: lat,
          longitude: lon,
          displayName: hit.display_name || fullQuery,
        }
        writeCache(POI_CACHE_PREFIX, cacheKey, found, poiMemoryCache)
        return found
      }
    }
  }

  const unresolved = { status: 'unresolved', query: cleanPlace }
  writeCache(POI_CACHE_PREFIX, cacheKey, unresolved, poiMemoryCache)
  return unresolved
}

