import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Info,
  Lightbulb,
  Loader2,
  MapPin,
  PieChart as PieChartIcon,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react'
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts'
import { WorkspaceLayout } from '../components/layout/WorkspaceLayout'
import { ActualExpensesSection } from '../components/budget/ActualExpensesSection'
import { useAuth } from '../hooks/useAuth'
import { computeBudgetIntelligence } from '../utils/budgetIntelligence'
import {
  calculateTripDays,
  calculateTripNights,
  formatDateRangeLabel,
  formatINR,
} from '../utils/plannerHelpers'
import {
  clearPlannerSession,
  isSessionOwnedBy,
  loadPlannerSessionForUser,
} from '../utils/tripStorage'

const DONUT_COLORS = ['#64D2C2', '#8DA5B8', '#E9C46A', '#F4A261', '#A3B18A']

export function SmartBudgetPage() {
  const { user, loading: authLoading, isAuthenticated } = useAuth()
  const currentUserId = user?.id || ''
  const [actualExpenseState, setActualExpenseState] = useState({
    tripId: '',
    expenses: [],
  })

  const handleExpensesChange = useCallback((tripId, nextExpenses) => {
    setActualExpenseState({ tripId, expenses: nextExpenses })
  }, [])

  const sessionState = useMemo(
    () => loadPlannerSessionForUser(currentUserId, { authLoading }),
    [currentUserId, authLoading],
  )

  useEffect(() => {
    if (authLoading || !sessionState) return
    if (!isSessionOwnedBy(sessionState, currentUserId)) {
      clearPlannerSession()
    }
  }, [authLoading, currentUserId, sessionState])

  if (authLoading) {
    return (
      <WorkspaceLayout>
        <div className="py-12 flex items-center gap-3 text-dark-on-surface-variant">
          <Loader2 className="w-5 h-5 animate-spin text-dark-accent" aria-hidden="true" />
          <span className="font-body text-body-md">Loading budget overview…</span>
        </div>
      </WorkspaceLayout>
    )
  }

  const visibleSession =
    sessionState && isSessionOwnedBy(sessionState, currentUserId)
      ? sessionState
      : null

  const form = visibleSession?.form || null
  const result = visibleSession?.generatedResult || null
  const itinerary = result?.itinerary || null
  const requestMeta = result?.request || null

  if (!itinerary || !form) {
    return (
      <WorkspaceLayout>
        <div className="py-10 flex flex-col items-start gap-4 max-w-xl">
          <span className="font-mono text-label-sm text-dark-accent uppercase">
            Smart Budget Dashboard
          </span>
          <h1 className="font-display text-display-md-mobile md:text-[34px] md:leading-[1.12] text-dark-on-surface">
            No active itinerary to analyze
          </h1>
          <p className="font-body text-body-md text-dark-on-surface-variant">
            Generate a trip in the AI Planner or open one of your saved trips to
            inspect estimated category breakdowns, per-day spend, and budget
            status.
          </p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to="/planner"
              className="px-5 py-2.5 rounded-full bg-dark-accent text-dark-on-accent hover:bg-dark-on-surface transition-colors inline-flex items-center gap-2 font-label text-label-md"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              Open AI Planner
            </Link>
            {isAuthenticated && (
              <Link
                to="/my-trips"
                className="px-5 py-2.5 rounded-full bg-dark-surface-card border border-dark-outline-variant hover:border-dark-accent text-dark-on-surface transition-colors inline-flex items-center gap-2 font-label text-label-md"
              >
                Saved Trips
                <ArrowRight className="w-4 h-4 text-dark-accent" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      </WorkspaceLayout>
    )
  }

  const destinationLabel =
    requestMeta?.destination || form.destination || 'Destination'
  const startDate = requestMeta?.startDate || form.startDate
  const endDate = requestMeta?.endDate || form.endDate
  const durationDays = Math.max(
    1,
    Number(itinerary.durationDays || calculateTripDays(startDate, endDate) || 1),
  )
  const nights = Math.max(
    0,
    Number(itinerary.nights ?? calculateTripNights(startDate, endDate) ?? 0),
  )
  const travellers = Math.max(
    1,
    Number(requestMeta?.travellers || form.travellers || 1),
  )

  const targetBudget = Math.max(
    0,
    Number(requestMeta?.budgetINR || form.budget || 0),
  )
  const breakdown = Array.isArray(itinerary.budgetBreakdown)
    ? itinerary.budgetBreakdown.filter((item) => item && item.category)
    : []
  const breakdownSum = breakdown.reduce(
    (sum, item) => sum + Math.max(0, Number(item.estimatedINR) || 0),
    0,
  )
  const estimatedTotal = Math.max(
    0,
    Number(itinerary.estimatedTotalINR ?? breakdownSum) || 0,
  )

  const diffINR = estimatedTotal - targetBudget
  const diffPct =
    targetBudget > 0 ? Math.round((Math.abs(diffINR) / targetBudget) * 100) : 0
  const isWithinBudget = diffINR <= 0

  const perTraveller = Math.round(estimatedTotal / travellers)
  const perDay = Math.round(estimatedTotal / durationDays)

  const chartData = breakdown
    .map((item, idx) => {
      const value = Math.max(0, Number(item.estimatedINR) || 0)
      return {
        name: item.category,
        value,
        notes: item.notes || '',
        sharePct:
          estimatedTotal > 0 ? Math.round((value / estimatedTotal) * 100) : 0,
        color: DONUT_COLORS[idx % DONUT_COLORS.length],
      }
    })
    .filter((item) => item.value > 0)

  const dateLabel = formatDateRangeLabel(startDate, endDate)

  const activeSavedTripId = visibleSession?.savedTripId || ''
  const activeActualExpenses =
    isAuthenticated &&
    activeSavedTripId &&
    actualExpenseState.tripId === activeSavedTripId
      ? actualExpenseState.expenses
      : []

  const intelligence = computeBudgetIntelligence({
    targetBudget,
    breakdown,
    actualExpenses: activeActualExpenses,
  })

  const getAlertStyle = (level) => {
    if (level === 'over') {
      return {
        badge: 'bg-dark-warning-container border-dark-warning/40 text-dark-warning',
        bar: '#E07A5F',
      }
    }
    if (level === 'full' || level === 'approaching') {
      return {
        badge: 'bg-dark-warning-container/60 border-dark-warning/30 text-dark-warning',
        bar: '#E9C46A',
      }
    }
    return {
      badge: 'bg-dark-accent-container border-dark-accent/40 text-dark-accent',
      bar: '#64D2C2',
    }
  }

  const overallStyle = getAlertStyle(intelligence.overallAlert.level)

  return (
    <WorkspaceLayout>
      <div className="space-y-5 pb-8">
        {/* Header */}
        <header className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 border-b border-dark-outline-variant pb-4">
          <div className="space-y-1.5">
            <div className="inline-flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-dark-accent" aria-hidden="true" />
              <span className="font-mono text-label-sm text-dark-accent uppercase">
                Smart Budget · AI Cost Estimates
              </span>
            </div>
            <h1 className="font-display text-display-sm text-dark-on-surface">
              {itinerary.tripTitle || `${destinationLabel} Budget`}
            </h1>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-dark-on-surface-variant font-body text-body-sm">
              <span className="inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5 text-dark-accent" aria-hidden="true" />
                {destinationLabel}
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-dark-accent" aria-hidden="true" />
                {dateLabel} ({durationDays} {durationDays === 1 ? 'Day' : 'Days'} /{' '}
                {nights} {nights === 1 ? 'Night' : 'Nights'})
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-dark-accent" aria-hidden="true" />
                {travellers} {travellers === 1 ? 'Traveller' : 'Travellers'}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Link
              to="/itinerary"
              className="px-4 py-2 rounded-full bg-dark-surface-card border border-dark-outline-variant hover:border-dark-accent text-dark-on-surface transition-colors font-label text-label-md"
            >
              View Itinerary
            </Link>
            <Link
              to="/planner"
              className="px-4 py-2 rounded-full bg-dark-accent text-dark-on-accent hover:bg-dark-on-surface transition-colors font-label text-label-md"
            >
              Edit Trip
            </Link>
          </div>
        </header>

        {/* Top Budget Metrics */}
        <section
          aria-label="Budget summary metrics"
          className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4"
        >
          <div className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-4 space-y-1">
            <span className="font-mono text-label-sm text-dark-on-surface-variant uppercase">
              Requested Budget
            </span>
            <p className="font-mono text-headline-md text-dark-on-surface tabular-nums">
              {formatINR(targetBudget)}
            </p>
            <p className="font-body text-body-sm text-dark-on-surface-variant">
              Total target for {travellers}{' '}
              {travellers === 1 ? 'traveller' : 'travellers'}
            </p>
          </div>

          <div className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-4 space-y-1">
            <span className="font-mono text-label-sm text-dark-on-surface-variant uppercase">
              Estimated Total
            </span>
            <p className="font-mono text-headline-md text-dark-accent tabular-nums">
              {formatINR(estimatedTotal)}
            </p>
            <p className="font-body text-body-sm text-dark-on-surface-variant">
              AI estimate across {breakdown.length} categories
            </p>
          </div>

          <div className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-4 space-y-1">
            <span className="font-mono text-label-sm text-dark-on-surface-variant uppercase">
              {diffINR <= 0 ? 'Remaining Planned Budget' : 'Over Target Budget'}
            </span>
            <p
              className={`font-mono text-headline-md tabular-nums ${
                isWithinBudget ? 'text-dark-accent' : 'text-dark-warning'
              }`}
            >
              {diffINR === 0
                ? '₹0'
                : diffINR < 0
                  ? formatINR(Math.abs(diffINR))
                  : formatINR(diffINR)}
            </p>
            <span
              className={`inline-block font-mono text-label-sm px-2.5 py-0.5 rounded-full border ${
                isWithinBudget
                  ? 'bg-dark-accent-container border-dark-accent/40 text-dark-accent'
                  : 'bg-dark-warning-container border-dark-warning/40 text-dark-warning'
              }`}
            >
              {diffINR === 0
                ? 'Exactly on budget'
                : diffINR < 0
                  ? `Within Budget (${diffPct}% under)`
                  : `Over Budget (${diffPct}% over)`}
            </span>
          </div>

          <div className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-4 space-y-1.5">
            <span className="font-mono text-label-sm text-dark-on-surface-variant uppercase">
              Unit Cost Estimates
            </span>
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-body text-body-sm text-dark-on-surface-variant">
                Per Traveller
              </span>
              <span className="font-mono text-title-md text-dark-on-surface tabular-nums">
                Est. {formatINR(perTraveller)}
              </span>
            </div>
            <div className="flex items-baseline justify-between gap-2">
              <span className="font-body text-body-sm text-dark-on-surface-variant">
                Per Day ({durationDays}d)
              </span>
              <span className="font-mono text-title-md text-dark-on-surface tabular-nums">
                Est. {formatINR(perDay)}
              </span>
            </div>
          </div>
        </section>

        {/* Donut Chart + Category Bars */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Donut Chart */}
          <section className="lg:col-span-5 rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 space-y-4">
            <div className="flex items-center gap-2 pb-3 border-b border-dark-outline-variant">
              <PieChartIcon className="w-4 h-4 text-dark-accent" aria-hidden="true" />
              <h2 className="font-headline text-title-lg text-dark-on-surface">
                Expense Share (Est.)
              </h2>
            </div>

            {chartData.length > 0 ? (
              <>
                <div className="relative w-full h-60">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={chartData}
                        dataKey="value"
                        nameKey="name"
                        cx="50%"
                        cy="50%"
                        innerRadius={58}
                        outerRadius={88}
                        paddingAngle={3}
                        stroke="none"
                      >
                        {chartData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        formatter={(value, name) => [
                          `Est. ${formatINR(value)}`,
                          name,
                        ]}
                        contentStyle={{
                          backgroundColor: '#181C20',
                          borderColor: '#353D43',
                          borderRadius: '8px',
                          color: '#E8E6E1',
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                  <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
                    <span className="font-mono text-[11px] uppercase text-dark-on-surface-variant">
                      Est. Total
                    </span>
                    <span className="font-mono text-title-md text-dark-on-surface tabular-nums">
                      {formatINR(estimatedTotal)}
                    </span>
                  </div>
                </div>

                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                  {chartData.map((entry) => (
                    <li
                      key={entry.name}
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-md bg-dark-surface border border-dark-outline-variant"
                    >
                      <span className="inline-flex items-center gap-2 min-w-0">
                        <span
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: entry.color }}
                          aria-hidden="true"
                        />
                        <span className="font-label text-label-sm text-dark-on-surface truncate">
                          {entry.name}
                        </span>
                      </span>
                      <span className="font-mono text-label-sm text-dark-on-surface-variant tabular-nums shrink-0">
                        {entry.sharePct}%
                      </span>
                    </li>
                  ))}
                </ul>
              </>
            ) : (
              <p className="font-body text-body-sm text-dark-on-surface-variant py-6">
                No category breakdown amounts available for this itinerary.
              </p>
            )}
          </section>

          {/* Category-wise Budget Bars */}
          <section className="lg:col-span-7 rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 space-y-4">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-dark-outline-variant">
              <div className="flex items-center gap-2">
                <Wallet className="w-4 h-4 text-dark-accent" aria-hidden="true" />
                <h2 className="font-headline text-title-lg text-dark-on-surface">
                  Category Breakdown (AI Estimates)
                </h2>
              </div>
              <span className="font-mono text-label-sm text-dark-on-surface-variant">
                {breakdown.length} categories
              </span>
            </div>

            <div className="space-y-3">
              {breakdown.map((item, idx) => {
                const amount = Math.max(0, Number(item.estimatedINR) || 0)
                const sharePct =
                  estimatedTotal > 0
                    ? Math.round((amount / estimatedTotal) * 100)
                    : 0
                const barColor = DONUT_COLORS[idx % DONUT_COLORS.length]

                return (
                  <div
                    key={item.category}
                    className="p-3.5 rounded-md bg-dark-surface border border-dark-outline-variant space-y-2"
                  >
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="font-label text-label-md text-dark-on-surface">
                        {item.category}
                      </span>
                      <div className="flex items-baseline gap-2 shrink-0">
                        <span className="font-mono text-label-sm text-dark-on-surface-variant tabular-nums">
                          {sharePct}%
                        </span>
                        <span className="font-mono text-label-md text-dark-accent tabular-nums">
                          Est. {formatINR(amount)}
                        </span>
                      </div>
                    </div>

                    <div className="h-2 rounded-full bg-dark-surface-secondary overflow-hidden">
                      <div
                        className="h-full rounded-full transition-all"
                        style={{
                          width: `${Math.min(100, Math.max(2, sharePct))}%`,
                          backgroundColor: barColor,
                        }}
                      />
                    </div>

                    {item.notes && (
                      <p className="font-body text-body-sm text-dark-on-surface-variant">
                        {item.notes}
                      </p>
                    )}
                  </div>
                )
              })}
            </div>
          </section>
        </div>

        {/* Budget Intelligence: Estimated vs Actual (Phase 10D) */}
        <section
          aria-label="Budget intelligence"
          className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 space-y-5"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-dark-outline-variant">
            <div className="flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-dark-accent" aria-hidden="true" />
              <h2 className="font-headline text-title-lg text-dark-on-surface">
                Estimated vs Actual Budget Intelligence
              </h2>
            </div>
            <span
              className={`self-start sm:self-auto font-mono text-label-sm px-3 py-1 rounded-full border tabular-nums ${overallStyle.badge}`}
            >
              {intelligence.overallAlert.label} · {intelligence.overallAlert.pct}% used
            </span>
          </div>

          {/* Overall Utilisation Bar */}
          <div className="p-4 rounded-md bg-dark-surface border border-dark-outline-variant space-y-2">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span className="font-label text-label-md text-dark-on-surface">
                Overall Budget Utilisation (Actual vs Target)
              </span>
              <span className="font-mono text-label-md text-dark-on-surface tabular-nums">
                Actual {formatINR(intelligence.totalActualINR)} /{' '}
                {formatINR(intelligence.targetBudget)}
                {intelligence.overallOverspendINR > 0
                  ? ` (${formatINR(intelligence.overallOverspendINR)} over)`
                  : ` (${formatINR(intelligence.overallRemainingINR)} remaining)`}
              </span>
            </div>
            <div className="h-2.5 rounded-full bg-dark-surface-secondary overflow-hidden">
              <div
                className="h-full rounded-full transition-all"
                style={{
                  width: `${Math.min(100, Math.max(0, intelligence.overallAlert.pct))}%`,
                  backgroundColor: overallStyle.bar,
                }}
              />
            </div>
          </div>

          {/* Category-wise Estimated vs Actual */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {intelligence.categories.map((cat) => {
              const style = getAlertStyle(cat.alert.level)
              return (
                <div
                  key={cat.key}
                  className="p-3.5 rounded-md bg-dark-surface border border-dark-outline-variant space-y-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-label text-label-md text-dark-on-surface">
                      {cat.label}
                    </span>
                    <span
                      className={`font-mono text-[11px] px-2 py-0.5 rounded-full border ${style.badge}`}
                    >
                      {cat.alert.label} ({cat.alert.pct}%)
                    </span>
                  </div>

                  <div className="h-2 rounded-full bg-dark-surface-secondary overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all"
                      style={{
                        width: `${Math.min(100, Math.max(0, cat.alert.pct))}%`,
                        backgroundColor: style.bar,
                      }}
                    />
                  </div>

                  <div className="flex items-center justify-between gap-2 font-mono text-body-sm tabular-nums">
                    <span className="text-dark-on-surface-variant">
                      AI Est. {formatINR(cat.estimatedINR)}
                    </span>
                    <span className="text-dark-on-surface">
                      Actual {formatINR(cat.actualINR)}
                    </span>
                  </div>

                  <p className="font-body text-body-sm text-dark-on-surface-variant">
                    {cat.overspendINR > 0
                      ? `Overspent by ${formatINR(cat.overspendINR)}`
                      : `Remaining allocation: ${formatINR(cat.remainingINR)}`}
                  </p>
                </div>
              )
            })}
          </div>

          {/* Rule-based Money-Saving Suggestions */}
          {intelligence.suggestions.length > 0 && (
            <div className="p-4 rounded-md bg-dark-surface border border-dark-outline-variant space-y-2">
              <div className="flex items-center gap-2 text-dark-accent">
                <Lightbulb className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="font-label text-label-md">
                  Rule-Based Saving Insights
                </span>
              </div>
              <ul className="space-y-1.5 list-disc list-inside text-dark-on-surface-variant font-body text-body-sm">
                {intelligence.suggestions.map((tip) => (
                  <li key={tip}>{tip}</li>
                ))}
              </ul>
            </div>
          )}
        </section>

        {/* Actual Expenses (Phase 10C) */}
        <ActualExpensesSection
          key={`${currentUserId || 'guest'}:${visibleSession?.savedTripId || 'unsaved'}`}
          isAuthenticated={isAuthenticated}
          savedTripId={visibleSession?.savedTripId || ''}
          targetBudget={targetBudget}
          defaultDate={startDate}
          onExpensesChange={handleExpensesChange}
        />

        {/* Budget Advisory & Disclaimer */}
        {itinerary.budgetConflictNote && (
          <div className="p-4 rounded-lg bg-dark-warning-container/70 border border-dark-warning/40 flex items-start gap-2.5">
            <AlertTriangle
              className="w-4 h-4 text-dark-warning shrink-0 mt-0.5"
              aria-hidden="true"
            />
            <div className="space-y-0.5">
              <span className="font-label text-label-md text-dark-warning">
                Budget Advisory
              </span>
              <p className="font-body text-body-sm text-dark-on-surface">
                {itinerary.budgetConflictNote}
              </p>
            </div>
          </div>
        )}

        <div className="p-4 rounded-lg bg-dark-surface-card border border-dark-outline-variant flex items-start gap-2.5">
          <Info
            className="w-4 h-4 text-dark-accent shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <p className="font-body text-body-sm text-dark-on-surface-variant">
            {itinerary.disclaimer ||
              'All budget figures are AI-generated estimates for planning purposes and not verified live booking prices.'}
          </p>
        </div>
      </div>
    </WorkspaceLayout>
  )
}
