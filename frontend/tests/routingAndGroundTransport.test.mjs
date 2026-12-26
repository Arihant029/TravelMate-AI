import test from 'node:test'
import assert from 'node:assert/strict'
import {
  clearRouteCache,
  fetchRoadRoute,
  formatRouteDuration,
} from '../src/services/routingService.js'
import {
  buildTransportFareCards,
  OFFICIAL_BOOKING_LINKS,
} from '../src/utils/transportOptions.js'

test('fetchRoadRoute normalizes OSRM distance/duration, caches results, and falls back to null', async () => {
  clearRouteCache()
  let calls = 0
  const mockFetch = async () => {
    calls += 1
    return new Response(
      JSON.stringify({
        routes: [{ distance: 584200, duration: 36900 }],
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )
  }

  const route = await fetchRoadRoute(
    { lat: 19.076, lon: 72.8777 },
    { lat: 15.2993, lon: 74.124 },
    { fetchImpl: mockFetch, bypassFlag: true },
  )
  assert.equal(calls, 1)
  assert.equal(route.distanceKm, 584)
  assert.equal(route.durationMinutes, 615)
  assert.equal(route.provider, 'OSRM (OpenStreetMap)')
  assert.equal(formatRouteDuration(route.durationMinutes), '10h 15m')

  const cached = await fetchRoadRoute(
    { lat: 19.076, lon: 72.8777 },
    { lat: 15.2993, lon: 74.124 },
    { fetchImpl: mockFetch, bypassFlag: true },
  )
  assert.equal(calls, 1)
  assert.equal(cached.distanceKm, 584)

  const invalid = await fetchRoadRoute(null, { lat: 15.2993, lon: 74.124 })
  assert.equal(invalid, null)

  // Verify { latitude, longitude } shape from geocodingService
  clearRouteCache()
  const geoRoute = await fetchRoadRoute(
    { latitude: 19.076, longitude: 72.8777 },
    { latitude: 15.2993, longitude: 74.124 },
    { fetchImpl: mockFetch, bypassFlag: true },
  )
  assert.equal(geoRoute.distanceKm, 584)
  assert.equal(geoRoute.durationMinutes, 615)
})

test('buildTransportFareCards attaches official external booking links for Train, Bus, and Cab', () => {
  for (const tabId of ['Train', 'Bus', 'Cab']) {
    const cards = buildTransportFareCards({
      tabId,
      distanceKm: 584,
      travellers: 2,
      roundTrip: true,
    })
    assert.ok(cards.length > 0)
    assert.equal(cards[0].officialBookingUrl, OFFICIAL_BOOKING_LINKS[tabId].url)
    assert.equal(cards[0].bookingProviderLabel, OFFICIAL_BOOKING_LINKS[tabId].label)
  }
})
