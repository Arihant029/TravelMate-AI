import test from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../src/app.js'
import { generateGeminiItinerary } from '../src/services/geminiItineraryService.js'
import { validateTripGenerationRequest } from '../src/validators/tripRequestValidator.js'

function getFutureDate(daysAhead) {
  const dt = new Date()
  dt.setDate(dt.getDate() + daysAhead)
  const y = dt.getFullYear()
  const m = String(dt.getMonth() + 1).padStart(2, '0')
  const d = String(dt.getDate()).padStart(2, '0')
  return `${y}-${m}-${d}`
}

function buildValidRequest() {
  return {
    prompt: 'Plan a 3-day trip from Jammu to New Delhi under ₹15,000',
    departure: 'Jammu',
    destination: 'New Delhi',
    startDate: getFutureDate(7),
    endDate: getFutureDate(10),
    travellers: 2,
    budgetINR: 15000,
    interests: ['Heritage Walks', 'Local Culinary'],
    accommodation: 'Boutique Stay',
    transport: 'Scenic Rail',
  }
}

function buildMockGeminiJson(req, { overBudget = false } = {}) {
  const staysCost = overBudget ? 9000 : 6000
  return JSON.stringify({
    tripTitle: `${req.durationDays}-Day ${req.destination} Heritage & Food Escape`,
    overview: `A balanced ${req.durationDays}-day itinerary from ${req.departure} to ${req.destination} tailored for ${req.travellers} travellers.`,
    disclaimer:
      'All INR costs, timings, and venue suggestions are AI estimates and not verified live prices.',
    durationDays: req.durationDays,
    nights: req.nights,
    estimatedTotalINR: overBudget ? 12000 : 13800, // intentionally mismatched to test deterministic sum
    budgetConflictNote: overBudget
      ? 'Selected preferences exceed the target ₹15,000 cap; consider express rail or hostel alternatives.'
      : '',
    highlights: ['Jama Masjid heritage walk', 'Local Old Delhi street food'],
    budgetBreakdown: [
      { category: 'Stays', estimatedINR: staysCost, notes: 'Estimated boutique stay total' },
      { category: 'Transport', estimatedINR: 3500, notes: 'Estimated rail and metro hops' },
      { category: 'Food & Dining', estimatedINR: 2800, notes: 'Estimated local meals' },
      { category: 'Attractions', estimatedINR: 1500, notes: 'Estimated entry fees' },
    ],
    affordableAlternatives: [
      {
        category: 'Stays',
        suggestion: 'Choose a Paharganj budget guesthouse instead of a boutique stay.',
        estimatedSavingsINR: 3000,
      },
    ],
    accommodationSuggestions: [
      {
        name: 'Connaught Heritage Stay',
        style: req.accommodation,
        area: 'Central Delhi',
        estimatedPerNightINR: 2000,
        isPreferred: true,
        reason: 'Metro access and heritage proximity.',
      },
    ],
    transportationSuggestions: [
      {
        mode: req.transport,
        routeOrTip: 'Express rail arrival plus Delhi Metro Violet/Yellow lines.',
        estimatedCostINR: 3500,
        isPreferred: true,
      },
    ],
    localFoodRecommendations: [
      {
        dishOrSpot: 'Old Delhi Chaat & Paratha Walk',
        mealType: 'Lunch',
        estimatedCostINR: 600,
        notes: 'Classic local street specialties.',
      },
    ],
    practicalTips: [
      'Carry a Metro smart card to avoid queue delays.',
      'Confirm monument closing days before finalizing each morning.',
    ],
    culturalAndSafetyNotes: [
      'Dress modestly when visiting religious landmarks.',
    ],
    days: [
      {
        dayNumber: 1,
        date: req.startDate,
        theme: 'Old Delhi & Heritage Landmarks',
        estimatedDailyExpenseINR: 4600,
        morning: {
          timeWindow: '08:30 AM – 12:00 PM',
          activity: 'Jama Masjid & Chandni Chowk Walk',
          attraction: 'Jama Masjid',
          estimatedCostINR: 600,
          notes: 'Start early before midday crowds.',
        },
        afternoon: {
          timeWindow: '01:00 PM – 04:30 PM',
          activity: 'Red Fort & Museum Stroll',
          attraction: 'Red Fort Complex',
          estimatedCostINR: 1200,
          notes: 'Estimated entry and lunch nearby.',
        },
        evening: {
          timeWindow: '05:30 PM – 08:30 PM',
          activity: 'India Gate Promenade',
          attraction: 'Kartavya Path',
          estimatedCostINR: 2800,
          notes: 'Includes dinner and arrival check-in.',
        },
      },
    ],
  })
}

async function startTestServer(app) {
  return new Promise((resolve) => {
    const server = app.listen(0, '127.0.0.1', () => {
      const addr = server.address()
      resolve({ server, baseUrl: `http://127.0.0.1:${addr.port}` })
    })
  })
}

test('GET /api/health returns service status without leaking secrets', async () => {
  const app = createApp()
  const { server, baseUrl } = await startTestServer(app)
  try {
    const res = await fetch(`${baseUrl}/api/health`)
    assert.equal(res.status, 200)
    const body = await res.json()
    assert.equal(body.status, 'ok')
    assert.equal(body.service, 'travelmate-ai-backend')
    assert.equal(typeof body.geminiConfigured, 'boolean')
    assert.ok(body.geminiModel)
    assert.equal(body.geminiApiKey, undefined)
  } finally {
    server.close()
  }
})

test('POST /api/trips/generate rejects invalid and past-date requests with 400', async () => {
  const app = createApp()
  const { server, baseUrl } = await startTestServer(app)
  try {
    const badRes = await fetch(`${baseUrl}/api/trips/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        prompt: 'hi',
        departure: '',
        destination: 'New Delhi',
        startDate: '2020-01-01',
        endDate: '2019-12-31',
        travellers: 0,
        budgetINR: 100,
        interests: [],
      }),
    })
    assert.equal(badRes.status, 400)
    const errBody = await badRes.json()
    assert.equal(errBody.error.code, 'VALIDATION_ERROR')
    assert.ok(errBody.error.details.prompt)
    assert.ok(errBody.error.details.departure)
    assert.ok(errBody.error.details.startDate)
    assert.ok(errBody.error.details.travellers)
    assert.ok(errBody.error.details.budgetINR)
  } finally {
    server.close()
  }
})

test('validateTripGenerationRequest computes inclusive calendar days and nights accurately and allows skipped interests', () => {
  const req = validateTripGenerationRequest({
    ...buildValidRequest(),
    startDate: getFutureDate(10),
    endDate: getFutureDate(13), // 3 nights => 4 calendar days
    interests: [],
  })
  assert.equal(req.nights, 3)
  assert.equal(req.durationDays, 4)
  assert.deepEqual(req.interests, [])
})

test('POST /api/trips/generate returns validated structured itinerary using mocked Gemini client', async () => {
  const app = createApp({
    generateItinerary: async (params) =>
      generateGeminiItinerary(params, {
        env: {
          geminiApiKey: 'test-key-placeholder',
          geminiModel: 'gemini-3.8-flash',
          geminiTimeoutMs: 5000,
        },
        createClient: () => ({
          interactions: {
            create: async () => ({
              output_text: buildMockGeminiJson(params),
            }),
          },
        }),
      }),
  })
  const { server, baseUrl } = await startTestServer(app)
  try {
    const payload = buildValidRequest()
    const res = await fetch(`${baseUrl}/api/trips/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    assert.equal(res.status, 200)
    const body = await res.json()
    assert.equal(body.meta.provider, 'gemini')
    assert.equal(body.meta.isEstimateOnly, true)
    assert.equal(body.itinerary.durationDays, 4)
    assert.equal(body.itinerary.nights, 3)
    assert.equal(body.itinerary.estimatedTotalINR, 13800)
    assert.equal(body.itinerary.budgetStatus, 'within_budget')
    assert.equal(body.itinerary.accommodationSuggestions[0].estimatedStayTotalINR, 6000)
    assert.equal(body.itinerary.days.length, 1)
    assert.equal(body.itinerary.days[0].morning.attraction, 'Jama Masjid')
    assert.ok(body.itinerary.practicalTips.length >= 2)
  } finally {
    server.close()
  }
})

test('generateGeminiItinerary enforces deterministic over_budget status and category sum', async () => {
  const params = validateTripGenerationRequest(buildValidRequest())
  const res = await generateGeminiItinerary(params, {
    env: {
      geminiApiKey: 'test-key-placeholder',
      geminiModel: 'gemini-3.8-flash',
      geminiTimeoutMs: 5000,
    },
    createClient: () => ({
      interactions: {
        create: async () => ({
          output_text: buildMockGeminiJson(params, { overBudget: true }),
        }),
      },
    }),
  })
  assert.equal(res.itinerary.estimatedTotalINR, 16800)
  assert.equal(res.itinerary.budgetStatus, 'over_budget')
  assert.equal(res.itinerary.budgetDifferenceINR, 1800)
  assert.equal(res.itinerary.budgetDifferencePct, 12)
})

test('generateGeminiItinerary handles missing key, invalid key, rate limits, and malformed JSON', async () => {
  const params = validateTripGenerationRequest(buildValidRequest())

  await assert.rejects(
    () =>
      generateGeminiItinerary(params, {
        env: {
          geminiApiKey: '',
          geminiModel: 'gemini-3.8-flash',
          geminiTimeoutMs: 5000,
        },
      }),
    (err) => err.code === 'GEMINI_NOT_CONFIGURED' && err.statusCode === 503,
  )

  await assert.rejects(
    () =>
      generateGeminiItinerary(params, {
        env: {
          geminiApiKey: 'bad-key',
          geminiModel: 'gemini-3.8-flash',
          geminiTimeoutMs: 5000,
        },
        createClient: () => ({
          interactions: {
            create: async () => {
              const e = new Error('API_KEY_INVALID')
              e.status = 401
              throw e
            },
          },
        }),
      }),
    (err) => err.code === 'GEMINI_AUTH_ERROR' && err.statusCode === 502,
  )

  await assert.rejects(
    () =>
      generateGeminiItinerary(params, {
        env: {
          geminiApiKey: 'rate-limited',
          geminiModel: 'gemini-3.8-flash',
          geminiTimeoutMs: 5000,
        },
        createClient: () => ({
          interactions: {
            create: async () => {
              const e = new Error('RESOURCE_EXHAUSTED')
              e.status = 429
              throw e
            },
          },
        }),
      }),
    (err) => err.code === 'GEMINI_RATE_LIMIT' && err.statusCode === 429,
  )

  await assert.rejects(
    () =>
      generateGeminiItinerary(params, {
        env: {
          geminiApiKey: 'valid-shape',
          geminiModel: 'gemini-3.8-flash',
          geminiTimeoutMs: 5000,
        },
        createClient: () => ({
          interactions: {
            create: async () => ({ output_text: 'not valid json {' }),
          },
        }),
      }),
    (err) => err.code === 'INVALID_AI_RESPONSE' && err.statusCode === 502,
  )
})
