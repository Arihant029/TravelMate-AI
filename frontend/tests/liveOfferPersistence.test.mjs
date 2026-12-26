import test from 'node:test'
import assert from 'node:assert/strict'
import {
  clearPlannerSession,
  loadPlannerSessionForUser,
  savePlannerSession,
} from '../src/utils/tripStorage.js'
import { computeLivePlannerBudget } from '../src/utils/liveBudgetEstimator.js'

test('savePlannerSession and loadPlannerSessionForUser preserve live flight and hotel offers', () => {
  const store = new Map()
  const originalWindow = globalThis.window
  globalThis.window = {
    sessionStorage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, String(v)),
      removeItem: (k) => store.delete(k),
    },
  }

  try {
    clearPlannerSession()
    const form = {
      departure: 'Mumbai',
      destination: 'Goa, India',
      startDate: '2027-01-15',
      endDate: '2027-01-18',
      travellers: 2,
      budget: 30000,
      transport: 'IndiGo (Non-stop)',
      accommodation: 'Calangute Beach Stay',
      selectedTransportOption: {
        id: 'off-1',
        tabId: 'Flight',
        transportLabel: 'IndiGo (Non-stop)',
        isLiveOffer: true,
        totalPriceINR: 16634,
        airlines: ['IndiGo'],
        stops: 0,
        legs: [{ from: 'BOM', to: 'GOI', departure: '2027-01-15T06:30:00', arrival: '2027-01-15T07:45:00' }],
        bookingUrl: 'https://routeanyday.com/go/off-1',
        observedAt: '2026-12-26T15:00:00Z',
        ttlSeconds: 1800,
        isLive: true,
      },
      selectedStayOption: {
        id: 'h-1',
        name: 'Calangute Beach Stay',
        isLiveOffer: true,
        totalPriceINR: 13128,
        pricePerNightINR: 4376,
        bookingUrl: 'https://routeanyday.com/go/h-1',
        observedAt: '2026-12-26T15:00:00Z',
        ttlSeconds: 3600,
        isLive: true,
      },
    }

    savePlannerSession({
      form,
      itinerary: { tripTitle: 'Goa Escape', days: [] },
      ownerUserId: 'user-1',
    })

    const loaded = loadPlannerSessionForUser('user-1')
    assert.equal(loaded.form.selectedTransportOption.totalPriceINR, 16634)
    assert.equal(loaded.form.selectedTransportOption.ttlSeconds, 1800)
    assert.equal(loaded.form.selectedStayOption.totalPriceINR, 13128)
    assert.equal(loaded.form.selectedStayOption.ttlSeconds, 3600)
  } finally {
    globalThis.window = originalWindow
  }
})

test('computeLivePlannerBudget enforces exact quoted flight and hotel totals simultaneously', () => {
  const budget = computeLivePlannerBudget({
    form: {
      destination: 'Goa, India',
      travellers: 2,
      transport: 'IndiGo (Non-stop)',
      accommodation: 'Calangute Beach Stay',
      selectedTransportOption: {
        id: 'off-1',
        tabId: 'Flight',
        transportLabel: 'IndiGo (Non-stop)',
        isLiveOffer: true,
        totalPriceINR: 16634,
      },
      selectedStayOption: {
        id: 'h-1',
        name: 'Calangute Beach Stay',
        isLiveOffer: true,
        totalPriceINR: 13128,
      },
    },
    routeDistanceKm: 580,
    destinationCountryCode: 'IN',
    days: 4,
    nights: 3,
  })

  const transport = budget.categories.find((c) => c.key === 'transport')
  const stays = budget.categories.find((c) => c.key === 'stays')
  assert.equal(transport.midINR, 16634)
  assert.ok(transport.detail.includes('(Quoted)'))
  assert.equal(stays.midINR, 13128)
  assert.ok(stays.detail.includes('(Quoted)'))
})
