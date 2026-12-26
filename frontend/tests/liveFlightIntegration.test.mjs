import test from 'node:test'
import assert from 'node:assert/strict'
import { resolveCityToIata } from '../src/utils/iataResolver.js'
import { computeLivePlannerBudget } from '../src/utils/liveBudgetEstimator.js'
import { searchLiveFlightsApi } from '../src/services/liveTravelService.js'

test('resolveCityToIata resolves Indian, international, and IATA inputs', () => {
  assert.equal(resolveCityToIata('Mumbai'), 'BOM')
  assert.equal(resolveCityToIata('Goa, India'), 'GOI')
  assert.equal(resolveCityToIata('New Delhi, India'), 'DEL')
  assert.equal(resolveCityToIata('Dubai, UAE'), 'DXB')
  assert.equal(resolveCityToIata('blr'), 'BLR')
  assert.equal(resolveCityToIata('Unknown Atlantis'), null)
})

test('computeLivePlannerBudget uses live flight totalPriceINR without double-counting return fares', () => {
  const budget = computeLivePlannerBudget({
    form: {
      destination: 'Goa, India',
      travellers: 2,
      accommodation: 'Budget Hotel',
      transport: 'Flight',
      selectedTransportOption: {
        id: 'live-offer-1',
        tabId: 'Flight',
        transportLabel: 'IndiGo (Non-stop)',
        isLiveOffer: true,
        totalPriceINR: 12400,
      },
    },
    routeDistanceKm: 580,
    destinationCountryCode: 'IN',
    days: 3,
    nights: 2,
  })

  const transport = budget.categories.find((c) => c.key === 'transport')
  assert.equal(transport.minINR, 12400)
  assert.equal(transport.maxINR, 12400)
  assert.equal(transport.midINR, 12400)
  assert.equal(transport.detail, 'IndiGo (Non-stop) (Quoted)')
})

test('searchLiveFlightsApi preserves freshness metadata and maps quota exhaustion', async () => {
  const originalFetch = globalThis.fetch
  try {
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          results: [{ id: 'f1', priceINR: 6400 }],
          count: 1,
          currency: 'INR',
          meta: { provider: 'routeanyday', isLive: false, cached: true },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )

    const res = await searchLiveFlightsApi(
      { origin: 'BOM', destination: 'GOI', departureDate: '2027-01-15', adults: 1 },
      { getAccessToken: async () => '', bypassFlag: true },
    )
    assert.equal(res.meta.isLive, false)
    assert.equal(res.meta.cached, true)

    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          error: { code: 'LIVE_PROVIDER_QUOTA_EXHAUSTED', message: 'Daily quota exhausted.' },
        }),
        { status: 429, headers: { 'Content-Type': 'application/json' } },
      )

    await assert.rejects(
      () =>
        searchLiveFlightsApi(
          { origin: 'BOM', destination: 'GOI', departureDate: '2027-01-15', adults: 1 },
          { getAccessToken: async () => '', bypassFlag: true },
        ),
      (err) => err.status === 429 && err.code === 'LIVE_PROVIDER_QUOTA_EXHAUSTED',
    )
  } finally {
    globalThis.fetch = originalFetch
  }
})

test('searchLiveFlightsApi rejects with 503 LIVE_TRAVEL_DISABLED when feature flag is off', async () => {
  await assert.rejects(
    () =>
      searchLiveFlightsApi(
        { origin: 'BOM', destination: 'GOI', departureDate: '2027-01-15', adults: 1 },
        { getAccessToken: async () => '' },
      ),
    (err) => err.status === 503 && err.code === 'LIVE_TRAVEL_DISABLED',
  )
})
