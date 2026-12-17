import { TRAVEL_MEDIA } from '../data/travelMedia.js'
import { findSupportedDestination } from '../data/mockPlannerData.js'
import { formatDestinationName } from '../utils/plannerHelpers.js'

/**
 * Keyless Wikimedia destination media service.
 * - Uses local photographs first for supported Stitch destinations.
 * - Falls back to Wikipedia PageImages + Wikimedia Commons metadata for any
 *   arbitrary city, country, or travel destination worldwide.
 * - Caches responses in memory and sessionStorage, filters out non-photo assets
 *   (maps, flags, SVGs, portraits), and returns full attribution metadata.
 */

const SESSION_CACHE_PREFIX = 'tm_dest_media_v1:'
const memoryCache = new Map()

const BLOCKED_IMAGE_PATTERNS =
  /(?:^|[\W_])(map|flag|logo|diagram|coat|arms|seal|word_?mark|montage|collage|plan|chart|icon|portrait|protest|attack|locator|emblem|stamp|coin|signature)(?:$|[\W_])|\.(svg|gif)$/i

const BLOCKED_PAGE_TITLES =
  /\b(disambiguation|attacks?|protests?|bombings?|elections?|murder|scandal|airport)\b/i

export function normalizeDestinationKey(name) {
  return String(name || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ')
}

function readSessionCache(key) {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return null
    const raw = window.sessionStorage.getItem(`${SESSION_CACHE_PREFIX}${key}`)
    return raw ? JSON.parse(raw) : null
  } catch {
    return null
  }
}

function writeSessionCache(key, value) {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return
    window.sessionStorage.setItem(
      `${SESSION_CACHE_PREFIX}${key}`,
      JSON.stringify(value),
    )
  } catch {
    // Ignore storage quota or private browsing errors
  }
}

function isUsableTravelPhoto(filename, width, height, mime) {
  if (!filename) return false
  if (BLOCKED_IMAGE_PATTERNS.test(filename)) return false
  if (mime && mime !== 'image/jpeg' && mime !== 'image/webp') return false
  if (typeof width === 'number' && typeof height === 'number') {
    if (width < 500 || width < height) return false
  }
  return true
}

function stripHtml(html) {
  return String(html || '')
    .replace(/<[^>]+>/g, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function findMediaEntryForLocalSrc(src) {
  return Object.values(TRAVEL_MEDIA).find((item) => item.src === src) || null
}

/**
 * Fetches attribution metadata for a Wikimedia Commons filename.
 */
async function fetchCommonsAttribution(filename, signal) {
  if (!filename) return null
  const normalizedTitle = filename.startsWith('File:') ? filename : `File:${filename}`
  const url = `https://commons.wikimedia.org/w/api.php?action=query&titles=${encodeURIComponent(
    normalizedTitle,
  )}&prop=imageinfo&iiprop=url|extmetadata&origin=*&format=json`

  try {
    const res = await fetch(url, { signal })
    if (!res.ok) return null
    const data = await res.json()
    const pages = data?.query?.pages ? Object.values(data.query.pages) : []
    const info = pages[0]?.imageinfo?.[0]
    if (!info) return null

    const artist = stripHtml(info.extmetadata?.Artist?.value) || 'Wikimedia Commons contributor'
    const license = info.extmetadata?.LicenseShortName?.value || 'Wikimedia Commons'
    const licenseUrl = info.extmetadata?.LicenseUrl?.value || ''
    const sourceUrl = info.descriptionurl || ''

    return { artist, license, licenseUrl, sourceUrl }
  } catch (err) {
    if (err?.name === 'AbortError') throw err
    return null
  }
}

/**
 * Queries English Wikipedia search + pageimages for a destination photo.
 */
async function fetchFromWikipedia(query, signal) {
  const url = `https://en.wikipedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
    query,
  )}&gsrlimit=5&prop=pageimages|extracts&exintro=1&explaintext=1&exsentences=1&piprop=thumbnail|name&pithumbsize=1280&origin=*&format=json`

  const res = await fetch(url, { signal })
  if (!res.ok) {
    throw new Error(`Wikipedia lookup failed (${res.status})`)
  }
  const data = await res.json()
  const pages = data?.query?.pages
    ? Object.values(data.query.pages).sort((a, b) => (a.index || 99) - (b.index || 99))
    : []

  for (const page of pages) {
    if (!page?.thumbnail?.source || BLOCKED_PAGE_TITLES.test(page.title || '')) {
      continue
    }
    const filename = page.pageimage || ''
    const { width, height, source } = page.thumbnail
    if (!isUsableTravelPhoto(filename, width, height)) {
      continue
    }

    const attribution = await fetchCommonsAttribution(filename, signal)
    return {
      image: source,
      imageAlt: `${formatDestinationName(query)} travel view`,
      extract: page.extract || '',
      attribution: attribution || {
        artist: 'Wikimedia Commons',
        license: 'Freely licensed',
        licenseUrl: '',
        sourceUrl: `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(filename)}`,
      },
    }
  }

  return null
}

/**
 * Fallback lookup directly against Wikimedia Commons file search when Wikipedia
 * does not yield a suitable landscape photograph (e.g. flag-only country articles).
 */
async function fetchFromCommonsSearch(query, signal) {
  const url = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
    query,
  )}&gsrnamespace=6&gsrlimit=8&prop=imageinfo&iiprop=url|size|mime|extmetadata&iiurlwidth=1280&origin=*&format=json`

  const res = await fetch(url, { signal })
  if (!res.ok) {
    throw new Error(`Commons lookup failed (${res.status})`)
  }
  const data = await res.json()
  const pages = data?.query?.pages
    ? Object.values(data.query.pages).sort((a, b) => (a.index || 99) - (b.index || 99))
    : []

  const queryTokens = normalizeDestinationKey(query)
    .split(/[\s,]+/)
    .filter((t) => t.length >= 3)

  for (const page of pages) {
    const info = page?.imageinfo?.[0]
    if (!info?.thumburl && !info?.url) continue

    const title = page.title || ''
    if (!isUsableTravelPhoto(title, info.width, info.height, info.mime)) {
      continue
    }

    const lowerTitle = title.toLowerCase()
    if (queryTokens.length > 0 && !queryTokens.some((token) => lowerTitle.includes(token))) {
      continue
    }

    return {
      image: info.thumburl || info.url,
      imageAlt: `${formatDestinationName(query)} landscape photograph`,
      extract: '',
      attribution: {
        artist: stripHtml(info.extmetadata?.Artist?.value) || 'Wikimedia Commons contributor',
        license: info.extmetadata?.LicenseShortName?.value || 'Wikimedia Commons',
        licenseUrl: info.extmetadata?.LicenseUrl?.value || '',
        sourceUrl: info.descriptionurl || '',
      },
    }
  }

  return null
}

/**
 * Resolves destination preview media synchronously if cached or locally supported,
 * or asynchronously via Wikimedia APIs.
 */
export function getCachedOrLocalDestinationMedia(destinationQuery, destinationId = '') {
  const matchedLocal = findSupportedDestination(destinationId, destinationQuery)
  if (matchedLocal) {
    const mediaMeta = findMediaEntryForLocalSrc(matchedLocal.image)
    return {
      status: 'ready',
      sourceType: 'local',
      image: matchedLocal.image,
      imageAlt: matchedLocal.imageAlt,
      region: matchedLocal.region,
      season: `Season: ${matchedLocal.season}`,
      title: formatDestinationName(destinationQuery) || matchedLocal.dest,
      caption: matchedLocal.caption,
      attribution: mediaMeta
        ? {
            artist: mediaMeta.author,
            license: mediaMeta.license,
            licenseUrl: mediaMeta.licenseUrl,
            sourceUrl: mediaMeta.sourceUrl,
          }
        : null,
    }
  }

  const key = normalizeDestinationKey(destinationQuery)
  if (!key || key.length < 2) {
    return {
      status: 'placeholder',
      sourceType: 'none',
      image: null,
      imageAlt: '',
      region: 'Custom Destination',
      season: 'Destination Preview',
      title: formatDestinationName(destinationQuery) || 'Choose a Destination',
      caption:
        'Enter any city, region, or country to retrieve destination preview imagery.',
      attribution: null,
    }
  }

  const memHit = memoryCache.get(key)
  if (memHit) return memHit

  const sessionHit = readSessionCache(key)
  if (sessionHit) {
    memoryCache.set(key, sessionHit)
    return sessionHit
  }

  return null
}

/**
 * Fetches worldwide destination photography via Wikimedia APIs for arbitrary
 * destinations not covered by local assets.
 */
export async function fetchDestinationMedia(destinationQuery, { signal } = {}) {
  const cleanName = formatDestinationName(destinationQuery)
  const key = normalizeDestinationKey(cleanName)

  const syncHit = getCachedOrLocalDestinationMedia(cleanName)
  if (syncHit) return syncHit

  const primaryQuery = cleanName.split(',')[0].trim() || cleanName

  let found = await fetchFromWikipedia(cleanName, signal)
  if (!found && primaryQuery !== cleanName) {
    found = await fetchFromWikipedia(primaryQuery, signal)
  }
  if (!found) {
    found = await fetchFromCommonsSearch(primaryQuery, signal)
  }

  const result = found
    ? {
        status: 'ready',
        sourceType: 'wikimedia',
        image: found.image,
        imageAlt: found.imageAlt,
        region: 'Global Destination',
        season: 'Wikimedia Preview',
        title: cleanName,
        caption:
          found.extract ||
          `Destination preview for ${cleanName}. Live itineraries, pricing, and weather forecasts connect in later phases.`,
        attribution: found.attribution,
      }
    : {
        status: 'placeholder',
        sourceType: 'none',
        image: null,
        imageAlt: '',
        region: 'Custom Destination',
        season: 'Preview Unavailable',
        title: cleanName,
        caption: `No Wikimedia photograph matched "${cleanName}". Simulated planning remains active below.`,
        attribution: null,
      }

  memoryCache.set(key, result)
  writeSessionCache(key, result)
  return result
}
