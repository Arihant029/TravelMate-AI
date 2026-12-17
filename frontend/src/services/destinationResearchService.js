/**
 * Lightweight Wikipedia / Wikimedia destination research service.
 * Retrieves verified encyclopedic overviews and source links without
 * fabricating destination facts or calling Gemini.
 */

const RESEARCH_CACHE_PREFIX = 'tm_wiki_research_v1:'
const memoryCache = new Map()

const BLOCKED_TITLES = /\b(disambiguation|attacks?|protests?|bombings?|murder|scandal)\b/i

function normalizeKey(value) {
  return String(value || '').trim().toLowerCase().replace(/\s+/g, ' ')
}

function readCache(key) {
  if (memoryCache.has(key)) return memoryCache.get(key)
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return null
    const raw = window.sessionStorage.getItem(`${RESEARCH_CACHE_PREFIX}${key}`)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    memoryCache.set(key, parsed)
    return parsed
  } catch {
    return null
  }
}

function writeCache(key, value) {
  memoryCache.set(key, value)
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return
    window.sessionStorage.setItem(
      `${RESEARCH_CACHE_PREFIX}${key}`,
      JSON.stringify(value),
    )
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Fetches a concise encyclopedic destination summary from Wikipedia.
 */
export async function fetchDestinationResearch(destinationQuery, { signal } = {}) {
  const clean = String(destinationQuery || '').trim()
  const key = normalizeKey(clean)

  if (!key || key.length < 2) {
    return { status: 'not_found', query: clean }
  }

  const cached = readCache(key)
  if (cached) return cached

  const url = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
    clean,
  )}&gsrlimit=4&prop=extracts|info&inprop=url&exintro=1&explaintext=1&exsentences=4&origin=*&format=json`

  const res = await fetch(url, { signal })
  if (!res.ok) {
    throw new Error(`Wikipedia research failed (${res.status})`)
  }

  const data = await res.json()
  const pages = data?.query?.pages
    ? Object.values(data.query.pages).sort((a, b) => (a.index || 99) - (b.index || 99))
    : []

  const primaryToken = clean.split(',')[0].trim().toLowerCase()

  for (const page of pages) {
    const title = page.title || ''
    const extract = String(page.extract || '').trim()
    if (!extract || BLOCKED_TITLES.test(title)) continue

    // Verify retrieved article matches the requested destination
    const titleLower = title.toLowerCase()
    const extractLower = extract.toLowerCase()
    if (
      primaryToken.length >= 3 &&
      !titleLower.includes(primaryToken) &&
      !extractLower.includes(primaryToken)
    ) {
      continue
    }

    const found = {
      status: 'found',
      title,
      overview: extract,
      sourceName: 'Wikipedia',
      sourceUrl:
        page.fullurl ||
        `https://en.wikipedia.org/wiki/${encodeURIComponent(title.replace(/\s+/g, '_'))}`,
    }
    writeCache(key, found)
    return found
  }

  const notFound = { status: 'not_found', query: clean }
  writeCache(key, notFound)
  return notFound
}
