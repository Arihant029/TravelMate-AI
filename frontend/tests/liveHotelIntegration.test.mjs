import test from 'node:test'
import assert from 'node:assert/strict'
import { computeLivePlannerBudget } from '../src/utils/liveBudgetEstimator.js'
import { searchLiveHotelsApi } from '../src/services/liveTravelService.js'

test('computeLivePlannerBudget uses live hotel totalPriceINR without double-counting nights or travellers', () => {
  const budget = computeLivePlannerBudget({
    form: {
      destination: 'Goa, India',
      travellers: 3,
      accommodation: 'Calangute Beach Stay',
      selectedStayOption: {
        id: 'h-1',
        name: 'Calangute Beach Stay',
        isLiveOffer: true,
        totalPriceINR: 9600,
        pricePerNightINR: 3200,
      },
      transport: 'Train',
    },
    routeDistanceKm: 580,
    destinationCountryCode: 'IN',
    days: 4,
    nights: 3,
  })

  const stays = budget.categories.find((c) => c.key === 'stays')
  assert.equal(stays.minINR, 9600)
  assert.equal(stays.maxINR, 9600)
  assert.equal(stays.midINR, 9600)
  assert.equal(stays.detail, 'Calangute Beach Stay (Quoted)')
})

test('computeLivePlannerBudget labels unavailable live hotel price as Estimated and never treats it as zero', () => {
  const budget = computeLivePlannerBudget({
    form: {
      destination: 'Goa, India',
      travellers: 2,
      accommodation: 'Ocean View Resort',
      selectedStayOption: {
        id: 'h-noprice',
        name: 'Ocean View Resort',
        isLiveOffer: true,
        totalPriceINR: null,
        pricePerNightINR: null,
      },
      transport: 'Train',
    },
    routeDistanceKm: 580,
    destinationCountryCode: 'IN',
    days: 3,
    nights: 2,
  })

  const stays = budget.categories.find((c) => c.key === 'stays')
  assert.ok(stays.midINR > 0)
  assert.ok(stays.detail.includes('(Estimated)'))
})

test('searchLiveHotelsApi preserves freshness metadata and handles quota exhaustion', async () => {
  const originalFetch = globalThis.fetch
  try {
    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          results: [
            {
              id: 'h-1',
              name: 'Calangute Beach Stay',
              pricePerNightINR: 3200,
              totalPriceINR: 9600,
              freeCancellation: true,
              bookingUrl: 'https://routeanyday.com/go/h-1',
            },
          ],
          count: 1,
          currency: 'INR',
          meta: { provider: 'routeanyday', isLive: true, cached: false },
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } },
      )

    const res = await searchLiveHotelsApi(
      { location: 'Goa, India', checkIn: '2027-01-15', checkOut: '2027-01-18', guests: 2 },
      { getAccessToken: async () => '', bypassFlag: true },
    )
    assert.equal(res.meta.isLive, true)
    assert.equal(res.meta.cached, false)
    assert.equal(res.results[0].totalPriceINR, 9600)

    globalThis.fetch = async () =>
      new Response(
        JSON.stringify({
          error: { code: 'LIVE_PROVIDER_QUOTA_EXHAUSTED', message: 'Daily quota exhausted.' },
        }),
        { status: 429, headers: { 'Content-Type': 'application/json' } },
      )

    await assert.rejects(
      () =>
        searchLiveHotelsApi(
          { location: 'Goa, India', checkIn: '2027-01-15', checkOut: '2027-01-18', guests: 2 },
          { getAccessToken: async () => '', bypassFlag: true },
        ),
      (err) => err.status === 429 && err.code === 'LIVE_PROVIDER_QUOTA_EXHAUSTED',
    )
  } finally {
    globalThis.fetch = originalFetch
  }
})
