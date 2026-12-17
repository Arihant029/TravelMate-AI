import { useState } from 'react'
import { CloudSun, Map, RefreshCw, Route, Sparkles, Wallet } from 'lucide-react'
import { PREVIEW_ITINERARY, WORKSPACE_CAPABILITIES } from '../../data/mockHomeData'

const CAPABILITY_ICONS = {
  Route,
  Wallet,
  CloudSun,
  Map,
  Sparkles,
  RefreshCw,
}

const DAY_TABS = [1, 2, 3]

/**
 * Asymmetrical editorial showcase of TravelMate AI capabilities alongside
 * an interactive 3-day sample itinerary preview card.
 */
export function AssistantPreview() {
  const [activeDay, setActiveDay] = useState(1)
  const dayStops = PREVIEW_ITINERARY.days[activeDay] || []

  return (
    <section
      id="assistant"
      className="py-section bg-dark-surface-card border-y border-dark-outline-variant"
    >
      <div className="max-w-[1600px] mx-auto px-4 sm:px-8 xl:px-14 grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-center">
        {/* Left 5 Cols: Editorial Narrative & Minimal Line-Icon Capabilities */}
        <div className="lg:col-span-5 flex flex-col gap-gutter-lg">
          <div className="flex flex-col gap-3">
            <span className="font-label text-label-md text-dark-accent uppercase">
              Agentic Workspace
            </span>
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-dark-on-surface text-balance">
              Intelligence that moves with your journey.
            </h2>
            <p className="font-body text-body-md text-dark-on-surface-variant text-pretty">
              No scattered spreadsheets or rigid templates. TravelMate AI coordinates
              pacing, budgets, weather shifts, and live map routes in one calm
              workspace.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-5 pt-2">
            {WORKSPACE_CAPABILITIES.map((cap) => {
              const Icon = CAPABILITY_ICONS[cap.icon]
              return (
                <div key={cap.id} className="flex items-start gap-3">
                  <div className="w-9 h-9 rounded-sm bg-dark-surface-secondary border border-dark-outline-variant text-dark-accent flex items-center justify-center shrink-0">
                    {Icon && <Icon className="w-[18px] h-[18px]" aria-hidden="true" />}
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <h3 className="font-label text-label-lg text-dark-on-surface">
                      {cap.title}
                    </h3>
                    <p className="font-body text-body-sm text-dark-on-surface-variant">
                      {cap.subtitle}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>

        {/* Right 7 Cols: Soft Dark AI Itinerary Dashboard Preview (Sample Placeholder Data) */}
        <div className="lg:col-span-7">
          <div className="rounded-xl bg-dark-surface border border-dark-outline-variant shadow-2xl overflow-hidden">
            {/* Workspace Top Bar */}
            <div className="px-6 py-4 bg-dark-surface-secondary border-b border-dark-outline-variant flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <span className="w-2.5 h-2.5 rounded-full bg-dark-accent" aria-hidden="true" />
                <span className="font-label text-label-lg text-dark-on-surface">
                  {PREVIEW_ITINERARY.title}
                </span>
              </div>
              <div className="flex items-center gap-3">
                <span className="font-mono text-label-sm px-3 py-1 rounded-full bg-dark-surface-card border border-dark-outline-variant text-dark-accent tabular-nums">
                  {PREVIEW_ITINERARY.budgetSummary}
                </span>
                <span className="font-mono text-label-sm px-3 py-1 rounded-full bg-dark-surface-card border border-dark-outline-variant text-dark-on-surface tabular-nums">
                  {PREVIEW_ITINERARY.weatherSummary}
                </span>
              </div>
            </div>

            {/* Interactive Day Selector */}
            <div className="px-6 pt-5 pb-3 border-b border-dark-outline-variant flex items-center justify-between gap-4">
              <div className="flex items-center gap-2" role="tablist" aria-label="Itinerary days">
                {DAY_TABS.map((day) => {
                  const isActive = day === activeDay
                  return (
                    <button
                      key={day}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveDay(day)}
                      className={`px-4 py-1.5 rounded-full transition-colors ${
                        isActive
                          ? 'bg-dark-accent text-dark-on-accent'
                          : 'bg-dark-surface-card border border-dark-outline-variant text-dark-on-surface-variant hover:text-dark-on-surface'
                      }`}
                    >
                      <span className="font-label text-label-md">Day 0{day}</span>
                    </button>
                  )
                })}
              </div>
              <span className="font-body text-body-sm text-dark-accent hidden sm:inline">
                Sample preview · Live weather synced
              </span>
            </div>

            {/* Workspace Body: Timeline + Route Map */}
            <div className="p-6 grid grid-cols-1 md:grid-cols-12 gap-6">
              <div className="md:col-span-7 flex flex-col gap-4">
                {dayStops.map((item) => (
                  <div
                    key={item.title}
                    className="p-4 rounded-md bg-dark-surface-card border border-dark-outline-variant flex items-start justify-between gap-3"
                  >
                    <div className="flex flex-col gap-1">
                      <span className="font-mono text-label-sm text-dark-accent tabular-nums">
                        {item.time}
                      </span>
                      <h4 className="font-label text-label-lg text-dark-on-surface">
                        {item.title}
                      </h4>
                      <p className="font-body text-body-sm text-dark-on-surface-variant">
                        {item.desc}
                      </p>
                    </div>
                    <span className="font-mono text-label-sm text-dark-on-surface tabular-nums shrink-0">
                      {item.cost}
                    </span>
                  </div>
                ))}
              </div>

              {/* Route Map Visual Card */}
              <div className="md:col-span-5 rounded-md bg-dark-surface-secondary border border-dark-outline-variant p-5 flex flex-col justify-between min-h-[260px] relative overflow-hidden">
                <div className="flex items-center justify-between z-10">
                  <span className="font-label text-label-md text-dark-on-surface">
                    Route Map
                  </span>
                  <span className="font-mono text-label-sm text-dark-accent tabular-nums">
                    {PREVIEW_ITINERARY.routeMeta.distance}
                  </span>
                </div>

                <svg
                  viewBox="0 0 220 140"
                  className="w-full h-32 my-2 z-10"
                  fill="none"
                  aria-hidden="true"
                >
                  <path
                    d="M25 110 C 70 95, 85 45, 130 55 C 165 62, 175 25, 198 30"
                    stroke="#79B8A1"
                    strokeWidth="2.5"
                    strokeDasharray="5 4"
                    strokeLinecap="round"
                  />
                  <circle cx="25" cy="110" r="6" fill="#E8E6E1" stroke="#79B8A1" strokeWidth="3" />
                  <circle cx="130" cy="55" r="6" fill="#E8E6E1" stroke="#79B8A1" strokeWidth="3" />
                  <circle cx="198" cy="30" r="6" fill="#79B8A1" />
                </svg>

                <div className="z-10 flex items-center justify-between pt-3 border-t border-dark-outline-variant">
                  <span className="font-body text-body-sm text-dark-on-surface-variant">
                    {PREVIEW_ITINERARY.routeMeta.stops}
                  </span>
                  <span className="font-label text-label-sm text-dark-accent">
                    {PREVIEW_ITINERARY.routeMeta.orderNote}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
