import test from 'node:test'
import assert from 'node:assert/strict'
import { createApp } from '../src/app.js'
import { validateConciergeChatRequest } from '../src/validators/conciergeRequestValidator.js'
import { validateAndNormalizeProposal } from '../src/validators/conciergeProposalSchema.js'
import { generateGeminiConciergeReply } from '../src/services/geminiConciergeService.js'

async function startTestServer(app) {
  const server = app.listen(0)
  await new Promise((resolve) => server.once('listening', resolve))
  const address = server.address()
  return {
    server,
    baseUrl: `http://127.0.0.1:${address.port}`,
  }
}

test('validateConciergeChatRequest bounds history and strips PII fields', () => {
  const history = Array.from({ length: 12 }, (_, idx) => ({
    role: idx % 2 === 0 ? 'user' : 'assistant',
    content: `Turn ${idx + 1}`,
  }))

  const sanitized = validateConciergeChatRequest({
    message: 'What can I swap on Day 2 to save ₹1,500?',
    history,
    itineraryContext: {
      destination: 'Goa, India',
      email: 'secret@example.com',
      fullName: 'Aarav Rao',
      userId: 'user-123',
      durationDays: 3,
      days: [
        {
          dayNumber: 1,
          theme: 'Coastal Heritage',
          morning: { attraction: 'Fontainhas' },
        },
      ],
    },
    preferences: {
      interests: ['Coastal & Coves'],
      travelStyle: 'Budget Explorer',
      travelPace: 'Relaxed',
      email: 'secret@example.com',
    },
    budgetSummary: {
      targetBudgetINR: 15000,
      estimatedTotalINR: 14200,
      actualSpentINR: 6000,
      remainingINR: 9000,
      status: 'normal',
    },
  })

  assert.equal(sanitized.history.length, 8)
  assert.equal(sanitized.history[0].content, 'Turn 5')
  assert.equal(sanitized.itineraryContext.destination, 'Goa, India')
  assert.equal(sanitized.itineraryContext.email, undefined)
  assert.equal(sanitized.itineraryContext.fullName, undefined)
  assert.equal(sanitized.itineraryContext.userId, undefined)
  assert.equal(sanitized.preferences.email, undefined)
  assert.equal(sanitized.budgetSummary.remainingINR, 9000)
})

test('POST /api/concierge/chat rejects empty message and invalid history with 400', async () => {
  const app = createApp()
  const { server, baseUrl } = await startTestServer(app)
  try {
    const res = await fetch(`${baseUrl}/api/concierge/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: '   ', history: 'invalid' }),
    })
    assert.equal(res.status, 400)
    const body = await res.json()
    assert.equal(body.error.code, 'VALIDATION_ERROR')
    assert.ok(body.error.details.message)
    assert.ok(body.error.details.history)
  } finally {
    server.close()
  }
})

test('POST /api/concierge/chat returns mocked Gemini advisory reply without leaking PII', async () => {
  let capturedPrompt = ''
  const app = createApp({
    generateConciergeReply: async (params) =>
      generateGeminiConciergeReply(params, {
        env: {
          geminiApiKey: 'test-key-placeholder',
          geminiModel: 'gemini-2.5-flash',
          geminiTimeoutMs: 5000,
        },
        createClient: () => ({
          models: {
            generateContent: async ({ contents }) => {
              capturedPrompt = contents
              return {
                text: 'Swap paid water sports on Day 2 for a free sunset walk at Aguada Fort.',
              }
            },
          },
        }),
      }),
  })

  const { server, baseUrl } = await startTestServer(app)
  try {
    const res = await fetch(`${baseUrl}/api/concierge/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'Any budget tips for Day 2?',
        itineraryContext: {
          destination: 'Goa, India',
          email: 'private@example.com',
          userId: 'uid-999',
        },
        budgetSummary: {
          targetBudgetINR: 15000,
          actualSpentINR: 12500,
          status: 'approaching',
        },
      }),
    })

    assert.equal(res.status, 200)
    const body = await res.json()
    assert.equal(body.meta.provider, 'gemini')
    assert.equal(body.meta.isAdvisoryOnly, true)
    assert.match(body.reply, /Aguada Fort/)
    assert.equal(capturedPrompt.includes('private@example.com'), false)
    assert.equal(capturedPrompt.includes('uid-999'), false)
    assert.equal(capturedPrompt.includes('Goa, India'), true)
  } finally {
    server.close()
  }
})

test('generateGeminiConciergeReply handles missing key, rate limits, and timeouts', async () => {
  const params = validateConciergeChatRequest({ message: 'Hello concierge' })

  await assert.rejects(
    () =>
      generateGeminiConciergeReply(params, {
        env: {
          geminiApiKey: '',
          geminiModel: 'gemini-2.5-flash',
          geminiTimeoutMs: 5000,
        },
      }),
    (err) => err.statusCode === 503 && err.code === 'GEMINI_NOT_CONFIGURED',
  )

  await assert.rejects(
    () =>
      generateGeminiConciergeReply(params, {
        env: {
          geminiApiKey: 'test-key',
          geminiModel: 'gemini-2.5-flash',
          geminiTimeoutMs: 5000,
        },
        createClient: () => ({
          models: {
            generateContent: async () => {
              const err = new Error('RESOURCE_EXHAUSTED quota exceeded')
              err.status = 429
              throw err
            },
          },
        }),
      }),
    (err) => err.statusCode === 429 && err.code === 'GEMINI_RATE_LIMIT',
  )

  await assert.rejects(
    () =>
      generateGeminiConciergeReply(params, {
        env: {
          geminiApiKey: 'test-key',
          geminiModel: 'gemini-2.5-flash',
          geminiTimeoutMs: 25,
        },
        createClient: () => ({
          models: {
            generateContent: () => new Promise(() => {}),
          },
        }),
      }),
    (err) => err.statusCode === 504 && err.code === 'GEMINI_TIMEOUT',
  )
})


test('Concierge preserves category overspending and forwards it to Gemini', async () => {
  const params = validateConciergeChatRequest({
    message: 'Am I overspending?',
    budgetSummary: {
      targetBudgetINR: 10000,
      actualSpentINR: 3000,
      remainingINR: 7000,
      status: 'Normal',
      categories: [
        {
          key: 'food',
          estimatedINR: 2500,
          actualINR: 3000,
          overspendINR: 500,
          status: 'Over budget',
          email: 'private@example.com',
          userId: 'private-user-id',
        },
      ],
    },
  })

  assert.equal(params.budgetSummary.status, 'Normal')
  assert.equal(params.budgetSummary.remainingINR, 7000)

  const food = params.budgetSummary.categories[0]

  assert.equal(food.label, 'Food & Dining')
  assert.equal(food.estimatedINR, 2500)
  assert.equal(food.actualINR, 3000)
  assert.equal(food.overspendINR, 500)
  assert.equal(food.status, 'Over budget')
  assert.equal(food.email, undefined)
  assert.equal(food.userId, undefined)

  let capturedPrompt = ''

  await generateGeminiConciergeReply(params, {
    env: {
      geminiApiKey: 'test-key',
      geminiModel: 'gemini-2.5-flash',
      geminiTimeoutMs: 5000,
    },
    createClient: () => ({
      models: {
        generateContent: async ({ contents }) => {
          capturedPrompt = contents
          return { text: 'Food budget exceeded by INR 500.' }
        },
      },
    }),
  })

  assert.ok(capturedPrompt.includes('"overspendINR":500'))
  assert.ok(capturedPrompt.includes('Food & Dining'))
  assert.ok(capturedPrompt.includes('Over budget'))
  assert.ok(!capturedPrompt.includes('private@example.com'))
  assert.ok(!capturedPrompt.includes('private-user-id'))
})

test('POST /api/concierge/chat returns a validated replace_activity proposal when requested', async () => {
  const app = createApp({
    generateConciergeReply: async (params) =>
      generateGeminiConciergeReply(params, {
        env: {
          geminiApiKey: 'test-key-placeholder',
          geminiModel: 'gemini-2.5-flash',
          geminiTimeoutMs: 5000,
        },
        createClient: () => ({
          models: {
            generateContent: async () => ({
              text: JSON.stringify({
                reply:
                  'You can replace the paid water sports on Day 2 afternoon with a free sunset walk at Aguada Fort.',
                proposal: {
                  type: 'replace_activity',
                  dayNumber: 2,
                  slot: 'afternoon',
                  originalActivity: 'Baga Water Sports',
                  replacement: {
                    attraction: 'Aguada Fort Sunset Walk',
                    timeWindow: '16:00 – 18:00',
                    notes: 'Free heritage fort viewpoints and sea breeze.',
                    estimatedCostINR: 0,
                  },
                  reason: 'Saves estimated activity spend while keeping coastal views.',
                  estimatedCostImpact: {
                    deltaINR: -1200,
                    direction: 'save',
                    label: 'Est. saves ~₹1,200',
                  },
                },
              }),
            }),
          },
        }),
      }),
  })

  const { server, baseUrl } = await startTestServer(app)
  try {
    const res = await fetch(`${baseUrl}/api/concierge/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message: 'Replace Day 2 afternoon Baga Water Sports with something free',
        itineraryContext: {
          destination: 'Goa, India',
          days: [
            {
              dayNumber: 2,
              theme: 'North Goa Coast',
              afternoon: { attraction: 'Baga Water Sports' },
            },
          ],
        },
      }),
    })

    assert.equal(res.status, 200)
    const body = await res.json()
    assert.match(body.reply, /Aguada Fort/)
    assert.ok(body.proposal?.proposalId)
    assert.equal(body.proposal.type, 'replace_activity')
    assert.equal(body.proposal.dayNumber, 2)
    assert.equal(body.proposal.slot, 'afternoon')
    assert.equal(body.proposal.originalActivity, 'Baga Water Sports')
    assert.equal(body.proposal.replacement.attraction, 'Aguada Fort Sunset Walk')
    assert.equal(body.proposal.estimatedCostImpact.direction, 'save')
  } finally {
    server.close()
  }
})

test('validateAndNormalizeProposal rejects malformed, mismatched, or contextless proposals', () => {
  const ctx = {
    daysSummary: [
      {
        dayNumber: 1,
        theme: 'Old Goa',
        slots: { morning: 'Basilica of Bom Jesus' },
      },
    ],
  }

  assert.equal(validateAndNormalizeProposal(null, ctx).proposal, null)

  assert.equal(
    validateAndNormalizeProposal(
      {
        type: 'replace_activity',
        dayNumber: 1,
        slot: 'morning',
        originalActivity: 'Basilica of Bom Jesus',
        replacement: { attraction: 'Fontainhas', notes: 'Walk' },
        reason: 'Closer',
      },
      null,
    ).rejectedReason,
    'NO_ITINERARY_CONTEXT',
  )

  assert.equal(
    validateAndNormalizeProposal(
      {
        type: 'replace_activity',
        dayNumber: 9,
        slot: 'morning',
        originalActivity: 'Basilica of Bom Jesus',
        replacement: { attraction: 'Fontainhas', notes: 'Walk' },
        reason: 'Closer',
      },
      ctx,
    ).rejectedReason,
    'TARGET_SLOT_NOT_FOUND',
  )

  assert.equal(
    validateAndNormalizeProposal(
      {
        type: 'replace_activity',
        dayNumber: 1,
        slot: 'morning',
        originalActivity: 'Wrong Activity',
        replacement: { attraction: 'Fontainhas', notes: 'Walk' },
        reason: 'Closer',
      },
      ctx,
    ).rejectedReason,
    'ORIGINAL_ACTIVITY_MISMATCH',
  )

  assert.equal(
    validateAndNormalizeProposal(
      {
        type: 'delete_day',
        dayNumber: 1,
        slot: 'morning',
        originalActivity: 'Basilica of Bom Jesus',
        replacement: { attraction: 'Fontainhas', notes: 'Walk' },
        reason: 'Closer',
      },
      ctx,
    ).rejectedReason,
    'UNSUPPORTED_PROPOSAL_TYPE',
  )
})

test('generateGeminiConciergeReply retries transient 503 once and succeeds', async () => {
  const params = validateConciergeChatRequest({ message: 'Best time for Goa?' })
  let attempts = 0

  const res = await generateGeminiConciergeReply(params, {
    env: {
      geminiApiKey: 'test-key',
      geminiModel: 'gemini-2.5-flash',
      geminiTimeoutMs: 5000,
    },
    retryBaseDelayMs: 5,
    createClient: () => ({
      models: {
        generateContent: async () => {
          attempts += 1
          if (attempts === 1) {
            const err = new Error('503 Service Unavailable')
            err.status = 503
            throw err
          }
          return { text: JSON.stringify({ reply: 'November to February is ideal.', proposal: null }) }
        },
      },
    }),
  })

  assert.equal(attempts, 2)
  assert.equal(res.reply, 'November to February is ideal.')
  assert.equal(res.proposal, null)
})

test('generateGeminiConciergeReply stops after one retry on repeated 503 and does not retry 429', async () => {
  const params = validateConciergeChatRequest({ message: 'Hello' })
  let unavailableAttempts = 0

  await assert.rejects(
    () =>
      generateGeminiConciergeReply(params, {
        env: {
          geminiApiKey: 'test-key',
          geminiModel: 'gemini-2.5-flash',
          geminiTimeoutMs: 5000,
        },
        retryBaseDelayMs: 5,
        createClient: () => ({
          models: {
            generateContent: async () => {
              unavailableAttempts += 1
              const err = new Error('UNAVAILABLE: high demand')
              err.status = 503
              throw err
            },
          },
        }),
      }),
    (err) => err.statusCode === 503 && err.code === 'GEMINI_UNAVAILABLE',
  )
  assert.equal(unavailableAttempts, 2)

  let quotaAttempts = 0
  await assert.rejects(
    () =>
      generateGeminiConciergeReply(params, {
        env: {
          geminiApiKey: 'test-key',
          geminiModel: 'gemini-2.5-flash',
          geminiTimeoutMs: 5000,
        },
        retryBaseDelayMs: 5,
        createClient: () => ({
          models: {
            generateContent: async () => {
              quotaAttempts += 1
              const err = new Error('RESOURCE_EXHAUSTED')
              err.status = 429
              throw err
            },
          },
        }),
      }),
    (err) => err.statusCode === 429 && err.code === 'GEMINI_RATE_LIMIT',
  )
  assert.equal(quotaAttempts, 1)
})

test('generateGeminiConciergeReply enforces overall timeout across 503 retry', async () => {
  const params = validateConciergeChatRequest({ message: 'Timeout test' })

  await assert.rejects(
    () =>
      generateGeminiConciergeReply(params, {
        env: {
          geminiApiKey: 'test-key',
          geminiModel: 'gemini-2.5-flash',
          geminiTimeoutMs: 30,
        },
        retryBaseDelayMs: 100,
        createClient: () => ({
          models: {
            generateContent: async () => {
              const err = new Error('503 Unavailable')
              err.status = 503
              throw err
            },
          },
        }),
      }),
    (err) => err.statusCode === 504 && err.code === 'GEMINI_TIMEOUT',
  )
})

