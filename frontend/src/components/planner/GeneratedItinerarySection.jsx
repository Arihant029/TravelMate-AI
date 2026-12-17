import { useState } from 'react'
import {
  AlertTriangle,
  BedDouble,
  Car,
  Clock,
  Info,
  Lightbulb,
  MapPin,
  RefreshCw,
  Sparkles,
  Utensils,
  Wallet,
} from 'lucide-react'
import { formatINR } from '../../utils/plannerHelpers'

const BUDGET_STATUS_STYLES = {
  within_budget: {
    label: 'Est. Within Budget',
    badgeClass:
      'bg-dark-accent-container border-dark-accent/35 text-dark-accent',
  },
  near_budget: {
    label: 'Est. Near Budget Cap',
    badgeClass:
      'bg-dark-warning-container border-dark-warning/40 text-dark-warning',
  },
  over_budget: {
    label: 'Est. Above Budget Cap',
    badgeClass:
      'bg-dark-warning-container border-dark-warning/40 text-dark-warning',
  },
}

const SLOT_LABELS = [
  { key: 'morning', label: 'Morning' },
  { key: 'afternoon', label: 'Afternoon' },
  { key: 'evening', label: 'Evening' },
]

/**
 * Renders the structured Gemini AI itinerary below the planner workspace,
 * preserving the Stitch dark cards, monospace metrics, and estimate labels.
 */
export function GeneratedItinerarySection({
  result,
  targetBudgetINR,
  isStale,
  isGenerating,
  onRegenerate,
}) {
  const [selectedDayIndex, setSelectedDayIndex] = useState(0)

  if (!result?.itinerary) return null

  const { itinerary, meta } = result
  const days = itinerary.days || []
  const safeDayIndex = selectedDayIndex < days.length ? selectedDayIndex : 0
  const activeDay = days[safeDayIndex]
  const budgetMeta =
    BUDGET_STATUS_STYLES[itinerary.budgetStatus] ||
    BUDGET_STATUS_STYLES.within_budget

  return (
    <section
      id="generated-itinerary"
      aria-label="AI generated itinerary"
      className="flex flex-col gap-gutter-lg pt-4 border-t border-dark-outline-variant"
    >
      {/* Stale Parameter Notice */}
      {isStale && (
        <div
          role="status"
          className="p-4 rounded-lg bg-dark-warning-container/70 border border-dark-warning/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
        >
          <div className="flex items-start gap-2.5 text-dark-warning">
            <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="flex flex-col gap-0.5">
              <span className="font-label text-label-lg">
                Trip parameters changed since this itinerary was generated
              </span>
              <span className="font-body text-body-sm text-dark-on-surface-variant">
                Regenerate to sync your itinerary with the updated destination, dates, travellers, or budget.
              </span>
            </div>
          </div>

          <button
            type="button"
            disabled={isGenerating}
            onClick={onRegenerate}
            className="self-start sm:self-auto px-4 py-2 rounded-full bg-dark-accent text-dark-on-accent hover:bg-dark-on-surface disabled:opacity-60 transition-colors inline-flex items-center gap-2 shrink-0"
          >
            <RefreshCw className="w-4 h-4" aria-hidden="true" />
            <span className="font-label text-label-md">Regenerate</span>
          </button>
        </div>
      )}

      {/* Overview Header Card */}
      <div className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 sm:p-6 shadow-lg flex flex-col gap-4">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-4">
          <div className="flex flex-col gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-label-sm px-3 py-1 rounded-full bg-dark-accent-container border border-dark-accent/35 text-dark-accent">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Gemini AI · {meta?.model || 'gemini-2.5-flash'}
              </span>
              <span
                className={`font-mono text-label-sm px-3 py-1 rounded-full border ${budgetMeta.badgeClass}`}
              >
                {budgetMeta.label}
              </span>
            </div>

            <h2 className="font-display text-headline-lg-mobile md:text-headline-md text-dark-on-surface text-balance">
              {itinerary.tripTitle}
            </h2>

            <p className="font-body text-body-md text-dark-on-surface-variant text-pretty max-w-4xl">
              {itinerary.overview}
            </p>
          </div>

          <div className="p-4 rounded-md bg-dark-surface border border-dark-outline-variant flex flex-col gap-1 shrink-0 min-w-[210px]">
            <span className="font-label text-label-sm text-dark-on-surface-variant uppercase">
              Estimated Total ({itinerary.durationDays}d)
            </span>
            <span className="font-mono text-headline-md text-dark-accent tabular-nums">
              {formatINR(itinerary.estimatedTotalINR)}
            </span>
            <span className="font-body text-body-sm text-dark-on-surface-variant tabular-nums">
              Target cap: {formatINR(targetBudgetINR)}
            </span>
          </div>
        </div>

        {/* Estimate Disclaimer */}
        <div className="px-3.5 py-2.5 rounded-sm bg-dark-surface border border-dark-outline-variant flex items-start gap-2.5">
          <Info
            className="w-4 h-4 text-dark-accent shrink-0 mt-0.5"
            aria-hidden="true"
          />
          <p className="font-body text-body-sm text-dark-on-surface-variant">
            {itinerary.disclaimer}
          </p>
        </div>
      </div>

      {/* Day-by-Day Itinerary & Budget Breakdown */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-gutter-lg items-start">
        {/* Left 7 Cols: Interactive Day Tabs & Morning/Afternoon/Evening Cards */}
        <div className="xl:col-span-7 rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 sm:p-6 shadow-lg flex flex-col gap-5">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-dark-outline-variant">
            <div
              className="flex flex-wrap items-center gap-2"
              role="tablist"
              aria-label="Generated itinerary days"
            >
              {days.map((day, idx) => {
                const active = idx === safeDayIndex
                return (
                  <button
                    key={day.dayNumber}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setSelectedDayIndex(idx)}
                    className={`px-3.5 py-1.5 rounded-full transition-colors font-label text-label-md ${
                      active
                        ? 'bg-dark-accent text-dark-on-accent'
                        : 'bg-dark-surface border border-dark-outline-variant text-dark-on-surface-variant hover:text-dark-on-surface'
                    }`}
                  >
                    Day {String(day.dayNumber).padStart(2, '0')}
                  </button>
                )
              })}
            </div>

            {activeDay && (
              <span className="font-mono text-label-sm text-dark-accent tabular-nums">
                Est. Day Spend: {formatINR(activeDay.estimatedDailyExpenseINR)}
              </span>
            )}
          </div>

          {activeDay && (
            <div className="flex flex-col gap-4">
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h3 className="font-headline text-title-lg text-dark-on-surface">
                  {activeDay.theme}
                </h3>
                <span className="font-mono text-body-sm text-dark-on-surface-variant">
                  {activeDay.date}
                </span>
              </div>

              {SLOT_LABELS.map(({ key, label }) => {
                const slot = activeDay[key]
                if (!slot) return null
                return (
                  <article
                    key={key}
                    className="p-4 rounded-md bg-dark-surface border border-dark-outline-variant flex flex-col gap-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <span className="font-mono text-label-sm px-2.5 py-0.5 rounded-full bg-dark-surface-secondary text-dark-accent inline-flex items-center gap-1.5">
                          <Clock className="w-3 h-3" aria-hidden="true" />
                          {label} · {slot.timeWindow}
                        </span>
                      </div>
                      <span className="font-mono text-label-sm text-dark-on-surface tabular-nums">
                        Est. {formatINR(slot.estimatedCostINR)}
                      </span>
                    </div>

                    <h4 className="font-label text-label-lg text-dark-on-surface">
                      {slot.activity}
                    </h4>

                    <div className="inline-flex items-center gap-1.5 text-dark-accent font-label text-label-sm">
                      <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>{slot.attraction}</span>
                    </div>

                    <p className="font-body text-body-sm text-dark-on-surface-variant">
                      {slot.notes}
                    </p>
                  </article>
                )
              })}
            </div>
          )}
        </div>

        {/* Right 5 Cols: Budget Breakdown, Stays, Transit, Food, Tips */}
        <div className="xl:col-span-5 flex flex-col gap-gutter-lg">
          {/* Budget Breakdown */}
          <div className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 shadow-lg flex flex-col gap-3">
            <div className="flex items-center gap-2 pb-2 border-b border-dark-outline-variant">
              <Wallet className="w-4 h-4 text-dark-accent" aria-hidden="true" />
              <h3 className="font-headline text-title-lg text-dark-on-surface">
                Estimated Budget Breakdown
              </h3>
            </div>
            <div className="flex flex-col gap-2.5">
              {itinerary.budgetBreakdown.map((item) => (
                <div
                  key={item.category}
                  className="p-3 rounded-md bg-dark-surface border border-dark-outline-variant flex items-start justify-between gap-3"
                >
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label text-label-md text-dark-on-surface">
                      {item.category}
                    </span>
                    <span className="font-body text-body-sm text-dark-on-surface-variant">
                      {item.notes}
                    </span>
                  </div>
                  <span className="font-mono text-label-md text-dark-accent tabular-nums shrink-0">
                    {formatINR(item.estimatedINR)}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Accommodations & Transport */}
          <div className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 shadow-lg flex flex-col gap-4">
            <div className="flex items-center gap-2 pb-2 border-b border-dark-outline-variant">
              <BedDouble className="w-4 h-4 text-dark-accent" aria-hidden="true" />
              <h3 className="font-headline text-title-lg text-dark-on-surface">
                Stays &amp; Transit (Est.)
              </h3>
            </div>

            {itinerary.accommodationSuggestions.map((stay) => (
              <div
                key={stay.name}
                className="p-3 rounded-md bg-dark-surface border border-dark-outline-variant flex flex-col gap-1"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-label text-label-md text-dark-on-surface">
                    {stay.name}
                  </span>
                  <span className="font-mono text-label-sm text-dark-accent tabular-nums">
                    ~{formatINR(stay.estimatedPerNightINR)}/night
                  </span>
                </div>
                <span className="font-body text-body-sm text-dark-on-surface-variant">
                  {stay.style} · {stay.area} — {stay.reason}
                </span>
              </div>
            ))}

            {itinerary.transportationSuggestions.map((transit, idx) => (
              <div
                key={`${transit.mode}-${idx}`}
                className="p-3 rounded-md bg-dark-surface border border-dark-outline-variant flex items-start justify-between gap-3"
              >
                <div className="flex items-start gap-2">
                  <Car
                    className="w-4 h-4 text-dark-accent shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label text-label-md text-dark-on-surface">
                      {transit.mode}
                    </span>
                    <span className="font-body text-body-sm text-dark-on-surface-variant">
                      {transit.routeOrTip}
                    </span>
                  </div>
                </div>
                <span className="font-mono text-label-sm text-dark-on-surface tabular-nums shrink-0">
                  ~{formatINR(transit.estimatedCostINR)}
                </span>
              </div>
            ))}
          </div>

          {/* Local Food & Practical Tips */}
          <div className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 shadow-lg flex flex-col gap-4">
            <div className="flex items-center gap-2 pb-2 border-b border-dark-outline-variant">
              <Utensils className="w-4 h-4 text-dark-accent" aria-hidden="true" />
              <h3 className="font-headline text-title-lg text-dark-on-surface">
                Local Food &amp; Practical Tips
              </h3>
            </div>

            <div className="flex flex-col gap-2">
              {itinerary.localFoodRecommendations.map((food) => (
                <div
                  key={food.dishOrSpot}
                  className="p-3 rounded-md bg-dark-surface border border-dark-outline-variant flex items-start justify-between gap-3"
                >
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label text-label-md text-dark-on-surface">
                      {food.dishOrSpot}
                    </span>
                    <span className="font-body text-body-sm text-dark-on-surface-variant">
                      {food.mealType} · {food.notes}
                    </span>
                  </div>
                  <span className="font-mono text-label-sm text-dark-accent tabular-nums shrink-0">
                    ~{formatINR(food.estimatedCostINR)}
                  </span>
                </div>
              ))}
            </div>

            {itinerary.practicalTips.length > 0 && (
              <ul className="flex flex-col gap-2 pt-2 border-t border-dark-outline-variant">
                {itinerary.practicalTips.map((tip) => (
                  <li
                    key={tip}
                    className="flex items-start gap-2 font-body text-body-sm text-dark-on-surface-variant"
                  >
                    <Lightbulb
                      className="w-4 h-4 text-dark-accent shrink-0 mt-0.5"
                      aria-hidden="true"
                    />
                    <span>{tip}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
