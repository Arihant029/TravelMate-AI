import test from 'node:test'
import assert from 'node:assert/strict'
import {
  applyItineraryProposal,
  buildActiveTripKey,
  buildConciergePayloadContext,
  buildConciergeWeatherSummary,
  computeProposalCostImpact,
  findDuplicateAttractionSlots,
  validateProposalForActiveTrip,
} from '../src/utils/conciergeContext.js'
import { updateSavedTripItinerary } from '../src/services/tripStorageService.js'

test('buildConciergePayloadContext includes trip, preferences, budget, and weather without PII', () => {
  const session = {
    form: {
      departure: 'Mumbai',
      destination: 'Goa, India',
      startDate: '2026-12-20',
      endDate: '2026-12-22',
      travellers: 2,
      budget: 20000,
      interests: ['Coastal & Coves'],
      accommodation: 'AI Recommended',
      transport: 'Train',
    },
    profileContext: { travelStyle: 'Balanced Comfort', travelPace: 'Relaxed' },
    generatedResult: {
      request: {
        departure: 'Mumbai',
        destination: 'Goa, India',
        startDate: '2026-12-20',
        endDate: '2026-12-22',
        travellers: 2,
        budgetINR: 20000,
      },
      itinerary: {
        tripTitle: 'Goa Coastal Escape',
        durationDays: 3,
        nights: 2,
        estimatedTotalINR: 18500,
        highlights: ['Fontainhas walk', 'Miramar sunset'],
        budgetBreakdown: [
          { category: 'Stays', estimatedINR: 8000 },
          { category: 'Food', estimatedINR: 4000 },
        ],
        days: [
          {
            dayNumber: 1,
            theme: 'Arrival',
            morning: { attraction: 'Fontainhas' },
          },
        ],
      },
    },
  }

  const profile = {
    user_id: 'secret-uid',
    full_name: 'Aarav Rao',
    preferred_accommodation: 'Boutique Stay',
    preferred_transport: 'Bus',
    travel_style: 'Budget Explorer',
  }

  const actualExpenses = [{ category: 'food', amount: 3500 }]

  const intel = {
    status: 'ready',
    weather: {
      current: { temperature: 29, condition: 'Clear sky' },
      daily: [],
    },
  }

  const ctx = buildConciergePayloadContext({
    session,
    profile,
    actualExpenses,
    intel,
  })

  assert.equal(ctx.itineraryContext.destination, 'Goa, India')
  assert.equal(ctx.itineraryContext.days.length, 1)
  assert.ok(
    ctx.itineraryContext.highlights.some((h) => h.includes('29°C, Clear sky')),
  )
  assert.equal(ctx.preferences.accommodation, 'Boutique Stay')
  assert.equal(ctx.preferences.transport, 'Train')
  assert.equal(ctx.preferences.travelStyle, 'Balanced Comfort')
  assert.equal(ctx.budgetSummary.targetBudgetINR, 20000)
  assert.equal(ctx.budgetSummary.actualSpentINR, 3500)
  assert.equal(ctx.budgetSummary.remainingINR, 16500)

  const serialized = JSON.stringify(ctx)
  assert.equal(serialized.includes('secret-uid'), false)
  assert.equal(serialized.includes('Aarav Rao'), false)
})

test('buildConciergeWeatherSummary notes Open-Meteo forecast range limitation cleanly', () => {
  const summary = buildConciergeWeatherSummary(
    {
      status: 'ready',
      weather: {
        current: { temperature: 24, condition: 'Partly cloudy' },
        daily: [{ date: '2026-12-16', tempMin: 20, tempMax: 27, precipitationProb: 10 }],
      },
    },
    '2027-03-10',
    '2027-03-14',
  )

  assert.match(summary, /24°C, Partly cloudy/)
  assert.match(summary, /beyond the Open-Meteo 16-day forecast window/)
})

test('buildConciergePayloadContext handles missing trip and guest state gracefully', () => {
  const ctx = buildConciergePayloadContext({
    session: null,
    profile: null,
    actualExpenses: [],
    intel: null,
  })
  assert.equal(ctx.itineraryContext, null)
  assert.equal(ctx.preferences, null)
  assert.equal(ctx.budgetSummary, null)
})

test('validateProposalForActiveTrip validates matching trip proposals and blocks cross-account/cross-trip/rejected proposals', () => {
  const session = {
    savedTripId: 'trip-goa-1',
    form: { destination: 'Goa, India', startDate: '2026-12-20', endDate: '2026-12-22' },
    generatedResult: {
      itinerary: {
        days: [
          {
            dayNumber: 2,
            afternoon: { attraction: 'Baga Water Sports' },
          },
        ],
      },
    },
  }

  const tripKey = buildActiveTripKey(session)
  const proposal = {
    proposalId: 'prop-1',
    type: 'replace_activity',
    dayNumber: 2,
    slot: 'afternoon',
    originalActivity: 'Baga Water Sports',
    replacement: { attraction: 'Aguada Fort Sunset Walk', notes: 'Free walk' },
    reason: 'Saves budget',
    tripKey,
    accountKey: 'user-a',
    status: 'pending',
  }

  assert.ok(
    validateProposalForActiveTrip(proposal, {
      session,
      accountKey: 'user-a',
      expectedAccountKey: 'user-a',
    }),
  )

  // Rejects cross-account proposal
  assert.equal(
    validateProposalForActiveTrip(proposal, {
      session,
      accountKey: 'user-b',
      expectedAccountKey: 'user-a',
    }),
    null,
  )

  // Rejects proposal when active trip changes
  assert.equal(
    validateProposalForActiveTrip(proposal, {
      session: { ...session, savedTripId: 'trip-manali-2' },
      accountKey: 'user-a',
      expectedAccountKey: 'user-a',
    }),
    null,
  )

  // Rejects dismissed/rejected proposal
  assert.equal(
    validateProposalForActiveTrip(
      { ...proposal, status: 'rejected' },
      { session, accountKey: 'user-a', expectedAccountKey: 'user-a' },
    ),
    null,
  )
})

test('applyItineraryProposal updates targeted activity, recalculates budget deterministically, and blocks duplicates/stale/unknown-cost-zeroing', () => {
  const baseSession = {
    form: {
      destination: 'Goa, India',
      startDate: '2026-12-20',
      endDate: '2026-12-21',
      budget: 10000,
    },
    generatedResult: {
      request: { budgetINR: 10000 },
      itinerary: {
        tripTitle: 'Goa Weekend',
        estimatedTotalINR: 9000,
        budgetDifferenceINR: -1000,
        budgetDifferencePct: 10,
        budgetStatus: 'within_budget',
        budgetBreakdown: [
          { category: 'Stays', estimatedINR: 5000 },
          { category: 'Activities', estimatedINR: 4000 },
        ],
        days: [
          {
            dayNumber: 1,
            theme: 'Arrival',
            estimatedDailyExpenseINR: 2000,
            morning: { attraction: 'Fontainhas', estimatedCostINR: 0, notes: 'Walk' },
            afternoon: {
              attraction: 'Baga Water Sports',
              estimatedCostINR: 2000,
              notes: 'Jet ski',
            },
            evening: { attraction: 'Miramar Beach', estimatedCostINR: 0, notes: 'Sunset' },
          },
        ],
      },
    },
  }

  const tripKey = buildActiveTripKey(baseSession)
  const proposal = {
    proposalId: 'prop-apply-1',
    type: 'replace_activity',
    dayNumber: 1,
    slot: 'afternoon',
    originalActivity: 'Baga Water Sports',
    replacement: {
      attraction: 'Aguada Fort Sunset Walk',
      notes: 'Free fort walk',
      estimatedCostINR: 500,
    },
    reason: 'Lower activity spend',
    tripKey,
    accountKey: 'guest',
    status: 'pending',
  }

  const appliedIds = new Set()
  const res = applyItineraryProposal({
    session: baseSession,
    proposal,
    accountKey: 'guest',
    expectedAccountKey: 'guest',
    appliedProposalIds: appliedIds,
  })

  assert.equal(res.applied, true)
  assert.equal(res.costDelta, -1500)
  const updatedItin = res.updatedSession.generatedResult.itinerary
  assert.equal(updatedItin.days[0].afternoon.attraction, 'Aguada Fort Sunset Walk')
  assert.equal(updatedItin.days[0].afternoon.estimatedCostINR, 500)
  assert.equal(updatedItin.days[0].estimatedDailyExpenseINR, 500)
  assert.equal(updatedItin.days[0].morning.attraction, 'Fontainhas')
  assert.equal(updatedItin.budgetBreakdown[1].estimatedINR, 2500)
  assert.equal(updatedItin.estimatedTotalINR, 7500)
  assert.equal(updatedItin.budgetStatus, 'within_budget')

  // Duplicate application blocked
  appliedIds.add(proposal.proposalId)
  const dup = applyItineraryProposal({
    session: res.updatedSession,
    proposal,
    accountKey: 'guest',
    expectedAccountKey: 'guest',
    appliedProposalIds: appliedIds,
  })
  assert.equal(dup.applied, false)
  assert.equal(dup.reason, 'DUPLICATE_PROPOSAL')

  // Unknown replacement cost preserves existing 2000 estimate instead of zeroing
  const unknownCostRes = applyItineraryProposal({
    session: baseSession,
    proposal: {
      ...proposal,
      proposalId: 'prop-unknown-cost',
      replacement: { attraction: 'Chapora Fort', notes: 'Scenic fort' },
    },
    accountKey: 'guest',
    expectedAccountKey: 'guest',
  })
  assert.equal(unknownCostRes.applied, true)
  assert.equal(unknownCostRes.costUpdated, false)
  assert.equal(
    unknownCostRes.updatedSession.generatedResult.itinerary.days[0].afternoon
      .estimatedCostINR,
    2000,
  )
  assert.equal(
    unknownCostRes.updatedSession.generatedResult.itinerary.estimatedTotalINR,
    9000,
  )

  // Saved trip application deferred until Phase 11D.4
  const savedRes = applyItineraryProposal({
    session: { ...baseSession, savedTripId: 'trip-123' },
    proposal: { ...proposal, proposalId: 'prop-saved', tripKey: 'saved:trip-123' },
    accountKey: 'user-a',
    expectedAccountKey: 'user-a',
  })
  assert.equal(savedRes.applied, false)
  assert.equal(savedRes.reason, 'SAVED_TRIP_PERSISTENCE_DEFERRED')

  // Saved trip computation allowed explicitly when allowSavedTrip=true
  const savedAllowedRes = applyItineraryProposal({
    session: { ...baseSession, savedTripId: 'trip-123' },
    proposal: { ...proposal, proposalId: 'prop-saved-ok', tripKey: 'saved:trip-123' },
    accountKey: 'user-a',
    expectedAccountKey: 'user-a',
    allowSavedTrip: true,
  })
  assert.equal(savedAllowedRes.applied, true)
})

test('Phase 11F: deterministic cost impact, explicit zero, activity title update, and duplicate attraction confirmation', () => {
  const session = {
    form: { destination: 'Goa, India', startDate: '2026-12-20', endDate: '2026-12-22', budget: 12000 },
    generatedResult: {
      request: { budgetINR: 12000 },
      itinerary: {
        tripTitle: 'Goa Escape',
        estimatedTotalINR: 8000,
        budgetBreakdown: [
          { category: 'Stays', estimatedINR: 5000 },
          { category: 'Activities', estimatedINR: 3000 },
        ],
        days: [
          {
            dayNumber: 1,
            estimatedDailyExpenseINR: 2500,
            morning: {
              activity: 'Water Sports Session',
              attraction: 'Baga Beach',
              estimatedCostINR: 2000,
              notes: 'Jet ski',
            },
            afternoon: {
              activity: 'Heritage Walk',
              attraction: 'Fontainhas',
              estimatedCostINR: 500,
              notes: 'Old Latin Quarter',
            },
          },
          {
            dayNumber: 2,
            estimatedDailyExpenseINR: 500,
            morning: {
              activity: 'Fort Visit',
              attraction: 'Aguada Fort',
              estimatedCostINR: 500,
              notes: 'Coastal fort',
            },
          },
        ],
      },
    },
  }

  const tripKey = buildActiveTripKey(session)

  // 1. Explicit zero replacement cost computes deterministic savings matching applied delta
  const zeroProposal = {
    proposalId: 'prop-zero',
    type: 'replace_activity',
    dayNumber: 1,
    slot: 'morning',
    originalActivity: 'Baga Beach',
    replacement: {
      activity: 'Sunset Coastal Walk',
      attraction: 'Miramar Beach',
      notes: 'Free beach walk',
      estimatedCostINR: 0,
    },
    estimatedCostImpact: { deltaINR: -999, direction: 'save', label: 'Wrong Gemini label' },
    reason: 'Free coastal option',
    tripKey,
    accountKey: 'guest',
  }

  const previewImpact = computeProposalCostImpact(zeroProposal, session)
  assert.equal(previewImpact.deltaINR, -2000)
  assert.equal(previewImpact.label, 'Est. saves ₹2,000')

  const zeroApplied = applyItineraryProposal({
    session,
    proposal: zeroProposal,
    accountKey: 'guest',
    expectedAccountKey: 'guest',
  })
  assert.equal(zeroApplied.applied, true)
  assert.equal(zeroApplied.costDelta, previewImpact.deltaINR)
  assert.equal(
    zeroApplied.updatedSession.generatedResult.itinerary.days[0].morning.activity,
    'Sunset Coastal Walk',
  )
  assert.equal(
    zeroApplied.updatedSession.generatedResult.itinerary.days[0].morning.attraction,
    'Miramar Beach',
  )
  assert.equal(
    zeroApplied.updatedSession.generatedResult.itinerary.days[0].morning.estimatedCostINR,
    0,
  )
  assert.equal(
    zeroApplied.updatedSession.generatedResult.itinerary.budgetBreakdown[1].estimatedINR,
    1000,
  )

  // 2. Null/missing replacement cost preserves existing cost even if Gemini sent deltaINR
  const nullCostProposal = {
    ...zeroProposal,
    proposalId: 'prop-null',
    replacement: {
      attraction: 'Chapora Fort',
      notes: 'Scenic fort',
      estimatedCostINR: null,
    },
  }
  const nullImpact = computeProposalCostImpact(nullCostProposal, session)
  assert.equal(nullImpact.costKnown, false)
  assert.equal(nullImpact.deltaINR, 0)
  const nullApplied = applyItineraryProposal({
    session,
    proposal: nullCostProposal,
    accountKey: 'guest',
    expectedAccountKey: 'guest',
  })
  assert.equal(nullApplied.applied, true)
  assert.equal(nullApplied.costUpdated, false)
  assert.equal(
    nullApplied.updatedSession.generatedResult.itinerary.days[0].morning.estimatedCostINR,
    2000,
  )

  // 3. Duplicate attraction in another slot (Day 2 morning: Aguada Fort) requires explicit confirmation
  const dupProposal = {
    ...zeroProposal,
    proposalId: 'prop-dup',
    replacement: {
      attraction: 'Aguada Fort',
      notes: 'Repeat visit',
      estimatedCostINR: 500,
    },
  }
  const dups = findDuplicateAttractionSlots(dupProposal, session)
  assert.equal(dups.length, 1)
  assert.equal(dups[0].dayNumber, 2)

  const blockedDup = applyItineraryProposal({
    session,
    proposal: dupProposal,
    accountKey: 'guest',
    expectedAccountKey: 'guest',
  })
  assert.equal(blockedDup.applied, false)
  assert.equal(blockedDup.reason, 'DUPLICATE_ATTRACTION_CONFIRMATION_REQUIRED')

  const confirmedDup = applyItineraryProposal({
    session,
    proposal: dupProposal,
    accountKey: 'guest',
    expectedAccountKey: 'guest',
    confirmDuplicateAttraction: true,
  })
  assert.equal(confirmedDup.applied, true)
})

test('updateSavedTripItinerary handles owner-scoped success, stale version, and DB failure', async () => {
  const buildMockClient = ({ user = { id: 'user-a' }, row = null, error = null } = {}) => {
    const filters = []
    let updatedPayload = null
    const chain = {
      update: (payload) => {
        updatedPayload = payload
        return chain
      },
      eq: (col, val) => {
        filters.push([col, val])
        return chain
      },
      select: () => chain,
      maybeSingle: async () => ({ data: row, error }),
    }
    return {
      filters,
      getUpdatedPayload: () => updatedPayload,
      client: {
        auth: {
          getUser: async () => ({ data: { user }, error: null }),
        },
        from: () => chain,
      },
    }
  }

  // 1. Success updates only itinerary, scoped by tripId + user_id + updated_at
  const okMock = buildMockClient({
    row: { id: 'trip-1', updated_at: '2026-12-16T10:05:00Z' },
  })
  const okRes = await updateSavedTripItinerary('trip-1', {
    itinerary: { tripTitle: 'Updated Goa' },
    expectedUpdatedAt: '2026-12-16T10:00:00Z',
    client: okMock.client,
  })
  assert.equal(okRes.error, null)
  assert.equal(okRes.data.updated_at, '2026-12-16T10:05:00Z')
  assert.deepEqual(okMock.getUpdatedPayload(), {
    itinerary: { tripTitle: 'Updated Goa' },
  })
  assert.deepEqual(okMock.filters, [
    ['id', 'trip-1'],
    ['user_id', 'user-a'],
    ['updated_at', '2026-12-16T10:00:00Z'],
  ])

  // 2. Stale version (0 rows matched)
  const staleMock = buildMockClient({ row: null, error: null })
  const staleRes = await updateSavedTripItinerary('trip-1', {
    itinerary: { tripTitle: 'Updated Goa' },
    expectedUpdatedAt: '2026-12-16T09:00:00Z',
    client: staleMock.client,
  })
  assert.equal(staleRes.data, null)
  assert.equal(staleRes.code, 'STALE_TRIP_VERSION')

  // 3. DB error
  const errMock = buildMockClient({
    row: null,
    error: new Error('RLS policy rejected update'),
  })
  const errRes = await updateSavedTripItinerary('trip-1', {
    itinerary: { tripTitle: 'Updated Goa' },
    expectedUpdatedAt: '2026-12-16T10:00:00Z',
    client: errMock.client,
  })
  assert.equal(errRes.data, null)
  assert.equal(errRes.code, 'DB_ERROR')
  assert.match(errRes.error.message, /RLS policy rejected update/)
})


const budgetRegressionSession = {
  form: {
    destination: 'Goa, India',
    travellers: 2,
    budget: 10000,
  },
  generatedResult: {
    request: {
      destination: 'Goa, India',
      budgetINR: 10000,
    },
    itinerary: {
      tripTitle: 'Goa Getaway',
      durationDays: 3,
      nights: 2,
      estimatedTotalINR: 10000,
      budgetBreakdown: [
        { category: 'Stays', estimatedINR: 3000 },
        { category: 'Transport', estimatedINR: 2000 },
        { category: 'Food', estimatedINR: 2500 },
        { category: 'Activities', estimatedINR: 1500 },
        { category: 'Miscellaneous', estimatedINR: 1000 },
      ],
      days: [],
    },
  },
}

test('Concierge context detects category overspending independently of overall budget', () => {
  const ctx = buildConciergePayloadContext({
    session: budgetRegressionSession,
    actualExpenses: [
      {
        category: 'food',
        amount: 3000,
        description: 'private-expense-description',
        user_id: 'private-user-id',
      },
    ],
  })

  const budget = ctx.budgetSummary
  const food = budget.categories.find((cat) => cat.key === 'food')

  assert.equal(budget.targetBudgetINR, 10000)
  assert.equal(budget.actualSpentINR, 3000)
  assert.equal(budget.remainingINR, 7000)
  assert.equal(budget.overallOverspendINR, 0)
  assert.equal(budget.status, 'Normal')
  assert.equal(budget.categories.length, 5)

  assert.equal(food.estimatedINR, 2500)
  assert.equal(food.actualINR, 3000)
  assert.equal(food.overspendINR, 500)
  assert.equal(food.remainingINR, 0)
  assert.equal(food.status, 'Over budget')

  const serialized = JSON.stringify(ctx)
  assert.ok(!serialized.includes('private-expense-description'))
  assert.ok(!serialized.includes('private-user-id'))
})

test('Concierge context separates actual and estimated remaining budget', () => {
  const ctx = buildConciergePayloadContext({
    session: budgetRegressionSession,
    actualExpenses: [],
  })

  assert.equal(ctx.budgetSummary.actualSpentINR, 0)
  assert.equal(ctx.budgetSummary.remainingINR, 10000)
  assert.equal(ctx.budgetSummary.estimatedRemainingINR, 0)
  assert.equal(ctx.budgetSummary.overallOverspendINR, 0)
})

