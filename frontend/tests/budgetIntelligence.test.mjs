import test from 'node:test'
import assert from 'node:assert/strict'
import {
  computeBudgetIntelligence,
  getBudgetAlertStatus,
  normalizeExpenseCategory,
} from '../src/utils/budgetIntelligence.js'

test('getBudgetAlertStatus handles 80%, 100%, over-budget, and zero-budget thresholds', () => {
  assert.deepEqual(getBudgetAlertStatus(0, 0), {
    level: 'normal',
    label: 'Normal',
    pct: 0,
  })
  assert.deepEqual(getBudgetAlertStatus(50, 0), {
    level: 'over',
    label: 'Over budget',
    pct: 100,
  })
  assert.equal(getBudgetAlertStatus(799, 1000).level, 'normal')
  assert.equal(getBudgetAlertStatus(800, 1000).level, 'approaching')
  assert.equal(getBudgetAlertStatus(999, 1000).level, 'approaching')
  assert.equal(getBudgetAlertStatus(1000, 1000).level, 'full')
  assert.equal(getBudgetAlertStatus(1000.5, 1000).level, 'over')
})

test('computeBudgetIntelligence handles empty expenses, missing categories, and zero allocations', () => {
  const result = computeBudgetIntelligence({
    targetBudget: 0,
    breakdown: [{ category: 'Accommodation', estimatedINR: 4000 }],
    actualExpenses: [],
  })

  assert.equal(result.totalActualINR, 0)
  assert.equal(result.overallAlert.level, 'normal')
  assert.equal(result.categories.length, 5)

  const stays = result.categories.find((c) => c.key === 'stays')
  const food = result.categories.find((c) => c.key === 'food')
  assert.equal(stays.estimatedINR, 4000)
  assert.equal(stays.actualINR, 0)
  assert.equal(stays.remainingINR, 4000)
  assert.equal(food.estimatedINR, 0)
  assert.equal(food.actualINR, 0)
  assert.ok(result.suggestions.length >= 1)
})

test('computeBudgetIntelligence aggregates decimal and multiple expenses and detects category + overall overspending', () => {
  assert.equal(normalizeExpenseCategory('Food & Dining'), 'food')
  assert.equal(normalizeExpenseCategory('Local Transport'), 'transport')

  const result = computeBudgetIntelligence({
    targetBudget: 10000,
    breakdown: [
      { category: 'Stays', estimatedINR: 5000 },
      { category: 'Food', estimatedINR: 2000 },
      { category: 'Transport', estimatedINR: 2000 },
      { category: 'Activities', estimatedINR: 1000 },
    ],
    actualExpenses: [
      { category: 'stays', amount: 5000 },
      { category: 'food', amount: 1500.25 },
      { category: 'food', amount: 800.5 },
      { category: 'transport', amount: 1600 },
      { category: 'activities', amount: 1500 },
    ],
  })

  // Total actual: 5000 + 2300.75 + 1600 + 1500 = 10400.75
  assert.equal(result.totalActualINR, 10400.75)
  assert.equal(result.overallOverspendINR, 400.75)
  assert.equal(result.overallRemainingINR, 0)
  assert.equal(result.overallAlert.level, 'over')

  const stays = result.categories.find((c) => c.key === 'stays')
  const food = result.categories.find((c) => c.key === 'food')
  const transport = result.categories.find((c) => c.key === 'transport')
  assert.equal(stays.alert.level, 'full')
  assert.equal(food.actualINR, 2300.75)
  assert.equal(food.overspendINR, 300.75)
  assert.equal(food.alert.level, 'over')
  assert.equal(transport.alert.level, 'approaching')
  assert.equal(transport.remainingINR, 400)
  assert.ok(result.suggestions.some((s) => s.includes('Food & Dining')))
})
