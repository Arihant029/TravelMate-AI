import { EXPENSE_CATEGORIES } from '../services/expenseService.js'
import { formatINR } from './plannerHelpers.js'

export const CANONICAL_CATEGORY_LABELS = {
  stays: 'Stays',
  transport: 'Transport',
  food: 'Food & Dining',
  activities: 'Activities',
  miscellaneous: 'Miscellaneous',
}

export function normalizeExpenseCategory(rawCategory) {
  const lower = String(rawCategory || '')
    .trim()
    .toLowerCase()
  if (!lower) return 'miscellaneous'
  if (lower.includes('stay') || lower.includes('accommodat') || lower.includes('hotel') || lower.includes('lodg')) {
    return 'stays'
  }
  if (lower.includes('transport') || lower.includes('transit') || lower.includes('flight') || lower.includes('train') || lower.includes('bus') || lower.includes('cab')) {
    return 'transport'
  }
  if (lower.includes('food') || lower.includes('meal') || lower.includes('dining') || lower.includes('eat')) {
    return 'food'
  }
  if (lower.includes('activit') || lower.includes('sight') || lower.includes('tour') || lower.includes('entry') || lower.includes('ticket')) {
    return 'activities'
  }
  if (EXPENSE_CATEGORIES.includes(lower)) return lower
  return 'miscellaneous'
}

/**
 * Deterministic spending alert classification:
 * - < 80%: normal
 * - 80-99%: approaching limit
 * - 100%: fully utilised
 * - > 100%: over budget
 */
export function getBudgetAlertStatus(actualAmount, budgetAmount) {
  const actual = Math.max(0, Number(actualAmount) || 0)
  const budget = Math.max(0, Number(budgetAmount) || 0)

  if (budget <= 0) {
    if (actual > 0) {
      return { level: 'over', label: 'Over budget', pct: 100 }
    }
    return { level: 'normal', label: 'Normal', pct: 0 }
  }

  const pct = Math.round((actual / budget) * 100)
  if (actual > budget) {
    return { level: 'over', label: 'Over budget', pct: Math.max(101, pct) }
  }
  if (actual === budget) {
    return { level: 'full', label: 'Fully utilised', pct: 100 }
  }
  if (actual >= budget * 0.8) {
    return { level: 'approaching', label: 'Approaching limit', pct: Math.min(99, Math.max(80, pct)) }
  }
  return { level: 'normal', label: 'Normal', pct: Math.min(79, pct) }
}

const CATEGORY_SAVING_TIPS = {
  stays: 'Consider guesthouses, hostels, or booking outside peak central zones to trim stay costs.',
  transport: 'Switch short cab rides to metro, local buses, or pre-booked rail passes where practical.',
  food: 'Balance sit-down restaurants with local eateries or included breakfast options.',
  activities: 'Pair paid attractions with free public beaches, heritage walks, and viewpoints.',
  miscellaneous: 'Cap impulse shopping and buffer small daily cash expenses.',
}

export function computeBudgetIntelligence({
  targetBudget = 0,
  breakdown = [],
  actualExpenses = [],
}) {
  const estimatedByCat = Object.fromEntries(
    EXPENSE_CATEGORIES.map((cat) => [cat, 0]),
  )
  const actualByCat = Object.fromEntries(
    EXPENSE_CATEGORIES.map((cat) => [cat, 0]),
  )

  for (const item of Array.isArray(breakdown) ? breakdown : []) {
    if (!item) continue
    const key = normalizeExpenseCategory(item.category)
    estimatedByCat[key] += Math.max(0, Number(item.estimatedINR) || 0)
  }

  for (const exp of Array.isArray(actualExpenses) ? actualExpenses : []) {
    if (!exp) continue
    const key = normalizeExpenseCategory(exp.category)
    actualByCat[key] += Math.max(0, Number(exp.amount) || 0)
  }

  const categories = EXPENSE_CATEGORIES.map((key) => {
    const estimatedINR = Math.round(estimatedByCat[key])
    const actualINR = Math.round(actualByCat[key] * 100) / 100
    const diff = actualINR - estimatedINR
    return {
      key,
      label: CANONICAL_CATEGORY_LABELS[key] || key,
      estimatedINR,
      actualINR,
      remainingINR: diff < 0 ? Math.abs(diff) : 0,
      overspendINR: diff > 0 ? diff : 0,
      alert: getBudgetAlertStatus(actualINR, estimatedINR),
    }
  })

  const totalActualINR = categories.reduce((sum, c) => sum + c.actualINR, 0)
  const cleanTarget = Math.max(0, Number(targetBudget) || 0)
  const overallDiff = totalActualINR - cleanTarget
  const overallAlert = getBudgetAlertStatus(totalActualINR, cleanTarget)

  const suggestions = []

  if (totalActualINR === 0) {
    suggestions.push(
      'Log your actual expenses as you spend to track real utilisation against AI category estimates.',
    )
  } else {
    if (overallAlert.level === 'over') {
      suggestions.push(
        `Overall spending exceeds your ${formatINR(cleanTarget)} target by ${formatINR(overallDiff)}. Pause non-essential upgrades to recover budget.`,
      )
    } else if (overallAlert.level === 'full') {
      suggestions.push(
        `You have utilised 100% of your ${formatINR(cleanTarget)} budget. Keep remaining days focused on low-cost or prepaid plans.`,
      )
    } else if (overallAlert.level === 'approaching') {
      suggestions.push(
        `You have used ${overallAlert.pct}% of your target budget with ${formatINR(Math.abs(overallDiff))} remaining.`,
      )
    }

    for (const cat of categories) {
      if (cat.overspendINR > 0) {
        suggestions.push(
          `${cat.label} is ${formatINR(cat.overspendINR)} above its AI estimate. ${CATEGORY_SAVING_TIPS[cat.key]}`,
        )
      } else if (cat.alert.level === 'approaching' && cat.estimatedINR > 0) {
        suggestions.push(
          `${cat.label} is at ${cat.alert.pct}% (${formatINR(cat.remainingINR)} left in allocation).`,
        )
      }
    }

    if (suggestions.length === 0) {
      const topRemaining = [...categories]
        .filter((c) => c.remainingINR > 0)
        .sort((a, b) => b.remainingINR - a.remainingINR)[0]
      if (topRemaining) {
        suggestions.push(
          `Spending is well within limits (${overallAlert.pct}% used). ${topRemaining.label} still has ${formatINR(topRemaining.remainingINR)} of estimated headroom.`,
        )
      }
    }
  }

  return {
    categories,
    totalActualINR,
    targetBudget: cleanTarget,
    overallRemainingINR: overallDiff < 0 ? Math.abs(overallDiff) : 0,
    overallOverspendINR: overallDiff > 0 ? overallDiff : 0,
    overallAlert,
    suggestions: suggestions.slice(0, 4),
  }
}
