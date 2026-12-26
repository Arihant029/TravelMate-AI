const OSRM_BASE_URL = 'https://router.project-osrm.org/route/v1/driving'
const ROUTE_CACHE_TTL_MS = 30 * 60 * 1000
const routeCache = new Map()

export function clearRouteCache() {
  routeCache.clear()
}

export function formatRouteDuration(minutes) {
  const total = Math.max(0, Math.round(Number(minutes) || 0))
  const hrs = Math.floor(total / 60)
  const mins = total % 60
  if (hrs === 0) return `${mins}m`
  if (mins === 0) return `${hrs}h`
  return `${hrs}h ${mins}m`
}

/**
 * Fetches road distance (km) and driving duration (minutes) from OSRM (OpenStreetMap).
 * Returns null on invalid coordinates, network failure, or abort.
 */
export async function fetchRoadRoute(
  originCoords,
  destCoords,
  { signal, fetchImpl = fetch, bypassFlag = false } = {},
) {
  const osrmEnabled =
    bypassFlag ||
    (typeof import.meta !== 'undefined' &&
      import.meta.env?.VITE_ENABLE_PUBLIC_OSRM === 'true')
  if (!osrmEnabled) {
    return null
  }
  const lat1 = Number(originCoords?.lat ?? originCoords?.latitude)
  const lon1 = Number(originCoords?.lon ?? originCoords?.lng ?? originCoords?.longitude)
  const lat2 = Number(destCoords?.lat ?? destCoords?.latitude)
  const lon2 = Number(destCoords?.lon ?? destCoords?.lng ?? destCoords?.longitude)

  if (
    !Number.isFinite(lat1) ||
    !Number.isFinite(lon1) ||
    !Number.isFinite(lat2) ||
    !Number.isFinite(lon2)
  ) {
    return null
  }

  const key = `${lat1.toFixed(3)},${lon1.toFixed(3)}->${lat2.toFixed(3)},${lon2.toFixed(3)}`
  const cached = routeCache.get(key)
  if (cached && Date.now() < cached.expiresAt) {
    return cached.data
  }

  try {
    const url = `${OSRM_BASE_URL}/${lon1},${lat1};${lon2},${lat2}?overview=false`
    const res = await fetchImpl(url, { signal })
    if (!res.ok) return null
    const json = await res.json()
    const route = json?.routes?.[0]
    if (!route || !Number.isFinite(route.distance) || !Number.isFinite(route.duration)) {
      return null
    }
    const data = {
      distanceKm: Math.max(1, Math.round(route.distance / 1000)),
      durationMinutes: Math.max(1, Math.round(route.duration / 60)),
      provider: 'OSRM (OpenStreetMap)',
    }
    routeCache.set(key, { data, expiresAt: Date.now() + ROUTE_CACHE_TTL_MS })
    return data
  } catch {
    return null
  }
}
