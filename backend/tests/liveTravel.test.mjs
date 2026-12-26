import test from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../src/app.js'
import {
  clearLiveTravelCache,
  searchLiveFlights,
  searchLiveHotels,
} from '../src/services/routeAnyDayService.js'

process.env.ENABLE_LIVE_TRAVEL = 'true'

async function withServer(deps, run) {
  const app = createApp(deps)
  const server = app.listen(0, '127.0.0.1')
  try {
    await new Promise((resolve) => server.once('listening', resolve))
    await run(`http://127.0.0.1:${server.address().port}`)
  } finally {
    await new Promise((resolve) => server.close(resolve))
  }
}

test('POST /api/live/flights/search and /api/live/hotels/search reject invalid inputs with 400', async () => {
  await withServer({}, async (base) => {
    const fRes = await fetch(`${base}/api/live/flights/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ origin: 'A', departureDate: '2020-01-01' }),
    })
    assert.equal(fRes.status, 400)
    assert.equal((await fRes.json()).error.code, 'VALIDATION_ERROR')

    const hRes = await fetch(`${base}/api/live/hotels/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ location: '', checkIn: '2027-01-10', checkOut: '2027-01-09' }),
    })
    assert.equal(hRes.status, 400)
    assert.equal((await hRes.json()).error.code, 'VALIDATION_ERROR')
  })
})

test('searchLiveFlights normalizes RouteAnyDay response and marks cache hits as cached (never live)', async () => {
  clearLiveTravelCache()
  let fetchCalls = 0
  const mockFetch = async () => {
    fetchCalls += 1
    return new Response(
      JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        result: {
          structuredContent: {
            currency: 'INR',
            freshness: { cached: false, observed_at: '2026-12-26T15:00:00Z', ttl_seconds: 1800 },
            results: [
              {
                offer_id: 'off-1',
                airlines: ['IndiGo'],
                cabin: 'economy',
                duration_minutes: 75,
                price_inr: 6400,
                booking_url: 'https://routeanyday.com/go/off-1',
                baggage: { carry_on_included: true },
                legs: [{ from: 'BOM', to: 'GOI', airline: 'IndiGo', flight_number: '6E 2070' }],
              },
            ],
          },
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )
  }

  const params = {
    origin: 'BOM',
    destination: 'GOI',
    departureDate: '2027-01-15',
    returnDate: '2027-01-18',
    adults: 2,
    cabin: 'economy',
    limit: 3,
  }

  const live = await searchLiveFlights(params, { fetchImpl: mockFetch })
  assert.equal(fetchCalls, 1)
  assert.equal(live.meta.isLive, true)
  assert.equal(live.meta.cached, false)
  assert.equal(live.results[0].priceINR, 6400)
  assert.equal(live.results[0].bookingUrl, 'https://routeanyday.com/go/off-1')

  // Second call hits short-lived cache -> must set isLive=false, cached=true
  const cached = await searchLiveFlights(params, { fetchImpl: mockFetch })
  assert.equal(fetchCalls, 1)
  assert.equal(cached.meta.isLive, false)
  assert.equal(cached.meta.cached, true)
})

test('searchLiveHotels normalizes hotel offers and maps upstream 429/timeout cleanly', async () => {
  clearLiveTravelCache()
  const okFetch = async () =>
    new Response(
      JSON.stringify({
        jsonrpc: '2.0',
        id: 2,
        result: {
          structuredContent: {
            freshness: { cached: false, observed_at: '2026-12-26T15:00:00Z', ttl_seconds: 3600 },
            results: [
              {
                offer_id: 'h-1',
                name: 'Calangute Beach Stay',
                address: 'Calangute, Goa, India',
                price_per_night_inr: 3200,
                total_price_inr: 9600,
                free_cancellation: true,
                booking_url: 'https://routeanyday.com/go/h-1',
              },
            ],
          },
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )

  const res = await searchLiveHotels(
    { location: 'Goa, India', checkIn: '2027-01-15', checkOut: '2027-01-18', guests: 2, limit: 3 },
    { fetchImpl: okFetch },
  )
  assert.equal(res.meta.isLive, true)
  assert.equal(res.results[0].pricePerNightINR, 3200)
  assert.equal(res.results[0].freeCancellation, true)

  clearLiveTravelCache()
  await assert.rejects(
    () =>
      searchLiveHotels(
        { location: 'Goa, India', checkIn: '2027-01-15', checkOut: '2027-01-18', guests: 2, limit: 3 },
        {
          fetchImpl: async () => new Response('Too Many Requests', { status: 429 }),
        },
      ),
    (err) => err.statusCode === 429 && err.code === 'LIVE_PROVIDER_RATE_LIMIT',
  )
})

test('searchLiveFlights deduplicates concurrent identical searches and preserves freshness metadata', async () => {
  clearLiveTravelCache()
  let fetchCalls = 0
  const delayedFetch = async () => {
    fetchCalls += 1
    await new Promise((resolve) => setTimeout(resolve, 25))
    return new Response(
      JSON.stringify({
        jsonrpc: '2.0',
        id: 3,
        result: {
          structuredContent: {
            freshness: { cached: false, observed_at: '2026-12-26T15:30:00Z', ttl_seconds: 1800 },
            results: [
              {
                offer_id: 'off-dedup',
                airlines: ['Air India'],
                price_inr: 5100,
                booking_url: 'https://routeanyday.com/go/off-dedup',
              },
            ],
          },
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )
  }

  const params = {
    origin: 'DEL',
    destination: 'BOM',
    departureDate: '2027-02-10',
    adults: 1,
    cabin: 'economy',
    limit: 3,
  }

  const [first, second] = await Promise.all([
    searchLiveFlights(params, { fetchImpl: delayedFetch }),
    searchLiveFlights(params, { fetchImpl: delayedFetch }),
  ])

  assert.equal(fetchCalls, 1)
  assert.equal(first.meta.isLive, true)
  assert.equal(second.meta.isLive, true)
  assert.equal(first.results[0].id, 'off-dedup')
  assert.equal(second.results[0].id, 'off-dedup')
})

test('global daily upstream quota protection enforces ROUTEANYDAY_DAILY_QUOTA and returns 429', async () => {
  clearLiveTravelCache()
  const prevQuota = process.env.ROUTEANYDAY_DAILY_QUOTA
  process.env.ROUTEANYDAY_DAILY_QUOTA = '1'
  try {
    let fetchCalls = 0
    const okFetch = async () => {
      fetchCalls += 1
      return new Response(
        JSON.stringify({
          jsonrpc: '2.0',
          id: 4,
          result: { structuredContent: { results: [] } },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )
    }

    await searchLiveFlights(
      { origin: 'BOM', destination: 'DEL', departureDate: '2027-03-01', adults: 1, cabin: 'economy', limit: 2 },
      { fetchImpl: okFetch },
    )
    assert.equal(fetchCalls, 1)

    await assert.rejects(
      () =>
        searchLiveHotels(
          { location: 'Jaipur, India', checkIn: '2027-03-01', checkOut: '2027-03-03', guests: 1, limit: 2 },
          { fetchImpl: okFetch },
        ),
      (err) => err.statusCode === 429 && err.code === 'LIVE_PROVIDER_QUOTA_EXHAUSTED',
    )
    assert.equal(fetchCalls, 1)
  } finally {
    if (prevQuota === undefined) {
      delete process.env.ROUTEANYDAY_DAILY_QUOTA
    } else {
      process.env.ROUTEANYDAY_DAILY_QUOTA = prevQuota
    }
    clearLiveTravelCache()
  }
})

test('bookingUrl validation rejects non-https and malformed URLs', async () => {
  clearLiveTravelCache()
  const mockFetch = async () =>
    new Response(
      JSON.stringify({
        jsonrpc: '2.0',
        id: 5,
        result: {
          structuredContent: {
            results: [
              { offer_id: 'f-bad-js', price_inr: 4000, booking_url: 'javascript:alert(1)' },
              { offer_id: 'f-bad-http', price_inr: 4100, booking_url: 'http://routeanyday.com/go/1' },
              { offer_id: 'f-bad-str', price_inr: 4200, booking_url: 'not-a-url' },
              { offer_id: 'f-ok', price_inr: 4300, booking_url: 'https://routeanyday.com/go/ok' },
            ],
          },
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )

  const res = await searchLiveFlights(
    { origin: 'BLR', destination: 'GOI', departureDate: '2027-04-01', adults: 1, cabin: 'economy', limit: 5 },
    { fetchImpl: mockFetch },
  )
  assert.equal(res.results[0].bookingUrl, '')
  assert.equal(res.results[1].bookingUrl, '')
  assert.equal(res.results[2].bookingUrl, '')
  assert.equal(res.results[3].bookingUrl, 'https://routeanyday.com/go/ok')
})

test('searchLiveFlights allows metro airport alternatives (GOX for GOI) and rejects mismatched destinations', async () => {
  clearLiveTravelCache()
  const mockFetch = async () =>
    new Response(
      JSON.stringify({
        jsonrpc: '2.0',
        id: 6,
        result: {
          structuredContent: {
            results: [
              {
                offer_id: 'f-metro-ok',
                price_inr: 6200,
                legs: [
                  { from: 'BOM', to: 'GOX' },
                  { from: 'GOX', to: 'BOM' },
                ],
              },
              {
                offer_id: 'f-mismatch',
                price_inr: 15000,
                legs: [
                  { from: 'BOM', to: 'DXB' },
                  { from: 'DXB', to: 'BOM' },
                ],
              },
            ],
          },
        },
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } },
    )

  const res = await searchLiveFlights(
    {
      origin: 'BOM',
      destination: 'GOI',
      departureDate: '2027-05-01',
      returnDate: '2027-05-04',
      adults: 1,
      cabin: 'economy',
      limit: 5,
    },
    { fetchImpl: mockFetch },
  )
  assert.equal(res.results.length, 1)
  assert.equal(res.results[0].id, 'f-metro-ok')
})
