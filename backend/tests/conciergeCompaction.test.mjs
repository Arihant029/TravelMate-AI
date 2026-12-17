import test from 'node:test'
import assert from 'node:assert/strict'
import { buildConciergePrompt } from '../src/services/geminiConciergeService.js'
import { validateConciergeChatRequest } from '../src/validators/conciergeRequestValidator.js'

function createParams(message) {
  return validateConciergeChatRequest({
    message,
    itineraryContext: {
      destination: 'Goa',
      durationDays: 10,
      travellers: 2,
      highlights: Array(5).fill('H'.repeat(100)),
      days: Array.from({ length: 10 }, (_, i) => ({
        dayNumber: i + 1,
        theme: 'T'.repeat(80),
        morning: { attraction: `Morning ${i + 1} ${'A'.repeat(65)}` },
        afternoon: { attraction: `Afternoon ${i + 1} ${'B'.repeat(65)}` },
        evening: { attraction: `Evening ${i + 1} ${'C'.repeat(65)}` },
      })),
    },
    budgetSummary: {
      targetBudgetINR: 10000,
      estimatedTotalINR: 9800,
      actualSpentINR: 3000,
      remainingINR: 7000,
      estimatedRemainingINR: 200,
      overallOverspendINR: 0,
      categories: [{
        key: 'food',
        estimatedINR: 2500,
        actualINR: 3000,
        remainingINR: 0,
        overspendINR: 500,
        status: 'Over budget',
      }],
    },
  })
}

function extractContext(params) {
  const prompt = buildConciergePrompt(params)
  const serialized = prompt
    .split('Trip Context (sanitized): ')[1]
    .split('\n\n')[0]

  assert.ok(serialized.length <= 3500)
  return JSON.parse(serialized)
}

test('Long concierge context remains valid JSON and preserves budget', () => {
  const params = createParams('Summarise my budget')
  const context = extractContext(params)

  assert.deepEqual(context.budget, params.budgetSummary)
  assert.equal(context.budget.remainingINR, 7000)
  assert.equal(context.budget.categories[0].overspendINR, 500)
})

test('Long concierge context preserves explicitly requested days', () => {
  const params = createParams('Replace Day 10 morning activity and compare Day 8')
  const context = extractContext(params)

  for (const number of [8, 10]) {
    const original = params.itineraryContext.daysSummary
      .find(day => day.dayNumber === number)

    const retained = context.itinerary.daysSummary
      .find(day => day.dayNumber === number)

    assert.ok(retained, `Day ${number} must be retained`)
    assert.deepEqual(retained.slots, original.slots)
  }
})

test('Context compaction does not mutate original itinerary or budget', () => {
  const params = createParams('Replace Day 10 morning activity')
  const before = JSON.stringify(params)

  extractContext(params)

  assert.equal(JSON.stringify(params), before)
})
