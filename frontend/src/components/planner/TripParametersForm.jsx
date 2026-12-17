import {
  ArrowLeft,
  ArrowRight,
  Bike,
  Bus,
  Calendar,
  Car,
  LocateFixed,
  MapPin,
  Plane,
  Sparkles,
  TrainFront,
  Users,
} from 'lucide-react'

import {
  ACCOMMODATION_DETAILS,
  ACCOMMODATION_OPTIONS,
  TRANSPORT_OPTIONS,
  TRAVEL_INTEREST_OPTIONS,
} from '../../data/mockPlannerData'

import {
  calculateTripDays,
  calculateTripNights,
  formatDestinationName,
  formatINR,
  getTodayISO,
} from '../../utils/plannerHelpers'

const TRANSPORT_ICONS = {
  'AI Recommended': Sparkles,
  Train: TrainFront,
  Bus,
  'Direct Flight': Plane,
  'Private Cab': Car,
  'Local Scooter': Bike,
}

/**
 * Compact two-step Trip Parameters Form:
 * - Step 1: Trip Essentials (departure, destination, dates, travellers, INR budget)
 * - Step 2: Optional Travel Preferences (interests, accommodations, transport)
 * Includes a sticky bottom navigation & Generate My Trip bar.
 */
export function TripParametersForm({
  step,
  onStepChange,
  form,
  errors,
  isGenerating,
  onFieldChange,
  onTravellersDelta,
  onToggleInterest,
  onClearInterests,
  onSkipAndGenerate,
  onSubmit,
}) {
  const days = calculateTripDays(form.startDate, form.endDate)
  const nights = calculateTripNights(form.startDate, form.endDate)
  const perDayBudget = Math.round(form.budget / days)
  const perTravellerBudget = Math.round(
    form.budget / Math.max(1, form.travellers),
  )
  const destLabel =
    formatDestinationName((form.destination || 'your destination').split(',')[0]) ||
    'Destination'

  const inputClass =
    'w-full bg-transparent border-0 p-0 font-body text-body-md text-dark-on-surface placeholder:text-dark-on-surface-variant focus:ring-0 focus:outline-none'

  const fieldClass = (error) =>
    `flex items-center gap-2.5 px-3 py-2 rounded-sm bg-dark-surface border transition-colors ${
      error
        ? 'border-dark-warning'
        : 'border-dark-outline-variant focus-within:border-dark-accent'
    }`

  return (
    <section
      aria-label="Trip parameters"
      className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-4 sm:p-5 shadow-lg flex flex-col gap-4"
    >
      {/* Step Indicator */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-dark-outline-variant"
        role="tablist"
        aria-label="Planner steps"
      >
        <div className="flex items-center gap-2">
          <button
            type="button"
            role="tab"
            aria-selected={step === 1}
            onClick={() => onStepChange(1)}
            className={`px-3 py-1.5 rounded-full font-label text-label-md transition-colors inline-flex items-center gap-2 ${
              step === 1
                ? 'bg-dark-accent text-dark-on-accent'
                : 'bg-dark-surface border border-dark-outline-variant text-dark-on-surface-variant hover:text-dark-on-surface'
            }`}
          >
            <span className="font-mono text-label-sm">01</span>
            <span>Trip Essentials</span>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={step === 2}
            onClick={() => onStepChange(2)}
            className={`px-3 py-1.5 rounded-full font-label text-label-md transition-colors inline-flex items-center gap-2 ${
              step === 2
                ? 'bg-dark-accent text-dark-on-accent'
                : 'bg-dark-surface border border-dark-outline-variant text-dark-on-surface-variant hover:text-dark-on-surface'
            }`}
          >
            <span className="font-mono text-label-sm">02</span>
            <span>Preferences (Optional)</span>
          </button>
        </div>

        <span className="font-mono text-label-sm text-dark-accent tabular-nums">
          {days} {days === 1 ? 'Day' : 'Days'} · {nights}{' '}
          {nights === 1 ? 'Night' : 'Nights'}
        </span>
      </div>

      <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
        {step === 1 ? (
          <>
            {/* Departure & Destination */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-dark-on-surface-variant">
                  Departure Location
                </span>
                <div className={fieldClass(errors.departure)}>
                  <LocateFixed
                    className="w-4 h-4 text-dark-on-surface-variant shrink-0"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={form.departure}
                    onChange={(e) => onFieldChange('departure', e.target.value)}
                    onBlur={(e) =>
                      onFieldChange(
                        'departure',
                        formatDestinationName(e.target.value),
                      )
                    }
                    placeholder="e.g. Bengaluru (BLR)"
                    className={inputClass}
                  />
                </div>
                {errors.departure && (
                  <span role="alert" className="text-body-sm text-dark-warning">
                    {errors.departure}
                  </span>
                )}
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-dark-on-surface-variant">
                  Destination
                </span>
                <div className={fieldClass(errors.destination)}>
                  <MapPin
                    className="w-4 h-4 text-dark-accent shrink-0"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={form.destination}
                    onChange={(e) =>
                      onFieldChange('destination', e.target.value)
                    }
                    onBlur={(e) =>
                      onFieldChange(
                        'destination',
                        formatDestinationName(e.target.value),
                      )
                    }
                    placeholder="e.g. Goa, India"
                    className={inputClass}
                  />
                </div>
                {errors.destination && (
                  <span role="alert" className="text-body-sm text-dark-warning">
                    {errors.destination}
                  </span>
                )}
              </label>
            </div>

            {/* Dates & Travellers */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-dark-on-surface-variant">
                  Departure Date
                </span>
                <div className={fieldClass(errors.startDate)}>
                  <Calendar
                    className="w-4 h-4 text-dark-on-surface-variant shrink-0"
                    aria-hidden="true"
                  />
                  <input
                    type="date"
                    min={getTodayISO()}
                    value={form.startDate || ''}
                    onChange={(e) =>
                      onFieldChange('startDate', e.target.value)
                    }
                    className={`${inputClass} [color-scheme:dark]`}
                  />
                </div>
                {errors.startDate && (
                  <span role="alert" className="text-body-sm text-dark-warning">
                    {errors.startDate}
                  </span>
                )}
              </label>

              <label className="flex flex-col gap-1">
                <span className="font-label text-label-md text-dark-on-surface-variant">
                  Return Date
                </span>
                <div className={fieldClass(errors.endDate)}>
                  <Calendar
                    className="w-4 h-4 text-dark-on-surface-variant shrink-0"
                    aria-hidden="true"
                  />
                  <input
                    type="date"
                    min={form.startDate || getTodayISO()}
                    value={form.endDate || ''}
                    onChange={(e) => onFieldChange('endDate', e.target.value)}
                    className={`${inputClass} [color-scheme:dark]`}
                  />
                </div>
                {errors.endDate && (
                  <span role="alert" className="text-body-sm text-dark-warning">
                    {errors.endDate}
                  </span>
                )}
              </label>

              <div className="flex flex-col gap-1">
                <span className="font-label text-label-md text-dark-on-surface-variant">
                  Travellers
                </span>
                <div className="flex items-center justify-between px-3 py-1.5 rounded-sm bg-dark-surface border border-dark-outline-variant">
                  <div className="flex items-center gap-2 min-w-0">
                    <Users
                      className="w-4 h-4 text-dark-on-surface-variant shrink-0"
                      aria-hidden="true"
                    />
                    <span className="font-body text-body-md text-dark-on-surface truncate tabular-nums">
                      {form.travellers}{' '}
                      {form.travellers === 1 ? 'Adult' : 'Adults'}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      aria-label="Decrease travellers"
                      onClick={() => onTravellersDelta(-1)}
                      disabled={form.travellers <= 1}
                      className="w-7 h-7 rounded-sm bg-dark-surface-secondary hover:bg-dark-outline disabled:opacity-40 text-dark-on-surface"
                    >
                      −
                    </button>
                    <button
                      type="button"
                      aria-label="Increase travellers"
                      onClick={() => onTravellersDelta(1)}
                      disabled={form.travellers >= 12}
                      className="w-7 h-7 rounded-sm bg-dark-surface-secondary hover:bg-dark-outline disabled:opacity-40 text-dark-on-surface"
                    >
                      +
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Budget Slider */}
            <div className="p-3.5 rounded-md bg-dark-surface border border-dark-outline-variant flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <label
                  htmlFor="budget-slider"
                  className="font-label text-label-md text-dark-on-surface"
                >
                  Target Total Budget (INR)
                </label>
                <span className="font-mono text-headline-md text-dark-accent tabular-nums">
                  {formatINR(form.budget)}
                </span>
              </div>

              <input
                id="budget-slider"
                type="range"
                min={5000}
                max={150000}
                step={1000}
                value={form.budget}
                onChange={(e) =>
                  onFieldChange('budget', Number(e.target.value))
                }
                className="w-full h-2 rounded-full bg-dark-surface-secondary cursor-pointer"
              />

              <div className="flex items-center justify-between gap-2 text-dark-on-surface-variant">
                <span className="font-mono text-body-sm tabular-nums">
                  ₹5,000
                </span>
                <span className="font-body text-body-sm text-center tabular-nums">
                  ~{formatINR(perDayBudget)} / day · ~
                  {formatINR(perTravellerBudget)} / traveller
                </span>
                <span className="font-mono text-body-sm tabular-nums">
                  ₹1,50,000
                </span>
              </div>
            </div>
          </>
        ) : (
          <>
            {/* Step 2: Travel Interests */}
            <div className="flex flex-col gap-2">
              <div className="flex items-center justify-between gap-2">
                <span className="font-label text-label-md text-dark-on-surface-variant">
                  Travel Interests (Optional)
                </span>
                {form.interests.length > 0 && (
                  <button
                    type="button"
                    onClick={onClearInterests}
                    className="font-label text-label-sm text-dark-on-surface-variant hover:text-dark-accent transition-colors"
                  >
                    Clear interests
                  </button>
                )}
              </div>

              <div className="flex flex-wrap gap-2">
                {TRAVEL_INTEREST_OPTIONS.map((interest) => {
                  const active = form.interests.includes(interest)
                  return (
                    <button
                      key={interest}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onToggleInterest(interest)}
                      className={`px-3 py-1.5 rounded-full border transition-colors ${
                        active
                          ? 'bg-dark-accent-container border-dark-accent text-dark-accent'
                          : 'bg-dark-surface border-dark-outline-variant text-dark-on-surface-variant hover:text-dark-on-surface'
                      }`}
                    >
                      <span className="font-label text-label-sm">
                        {interest}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Compact Accommodation Cards */}
            <div className="flex flex-col gap-2">
              <span className="font-label text-label-md text-dark-on-surface-variant">
                Accommodation Preference
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {ACCOMMODATION_OPTIONS.map((style) => {
                  const active = form.accommodation === style
                  return (
                    <button
                      key={style}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onFieldChange('accommodation', style)}
                      className={`p-2.5 rounded-sm border text-left transition-colors flex flex-col gap-0.5 ${
                        active
                          ? 'bg-dark-accent-container border-dark-accent text-dark-accent'
                          : 'bg-dark-surface border-dark-outline-variant text-dark-on-surface-variant hover:text-dark-on-surface'
                      }`}
                    >
                      <span className="font-label text-label-md text-dark-on-surface">
                        {style}
                      </span>
                      <span className="font-body text-body-sm text-dark-on-surface-variant line-clamp-1">
                        {ACCOMMODATION_DETAILS[style] || 'Travel stay'}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Icon-Based Transportation Options */}
            <div className="flex flex-col gap-2">
              <span className="font-label text-label-md text-dark-on-surface-variant">
                Transportation Preference
              </span>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {TRANSPORT_OPTIONS.map((mode) => {
                  const active = form.transport === mode
                  const Icon = TRANSPORT_ICONS[mode] || Sparkles
                  return (
                    <button
                      key={mode}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onFieldChange('transport', mode)}
                      className={`px-3 py-2 rounded-sm border transition-colors flex items-center gap-2 ${
                        active
                          ? 'bg-dark-accent-container border-dark-accent text-dark-accent'
                          : 'bg-dark-surface border-dark-outline-variant text-dark-on-surface-variant hover:text-dark-on-surface'
                      }`}
                    >
                      <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                      <span className="font-label text-label-md truncate">
                        {mode}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          </>
        )}

        {/* Sticky Action Bar */}
        <div className="sticky bottom-3 z-20 rounded-md bg-dark-surface/95 backdrop-blur-xl border border-dark-outline-variant px-3.5 py-3 shadow-xl flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <span className="font-body text-body-sm text-dark-on-surface-variant tabular-nums">
            {destLabel} · {days}d/{nights}n · {form.travellers}{' '}
            {form.travellers === 1 ? 'Adult' : 'Adults'} ·{' '}
            {formatINR(form.budget)}
          </span>

          <div className="flex flex-wrap items-center gap-2 justify-end">
            {step === 1 ? (
              <>
                <button
                  type="button"
                  onClick={() => onStepChange(2)}
                  className="px-4 py-2.5 rounded-full bg-dark-surface-secondary border border-dark-outline-variant hover:border-dark-accent text-dark-on-surface transition-colors inline-flex items-center gap-1.5"
                >
                  <span className="font-label text-label-md">Preferences</span>
                  <ArrowRight className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="submit"
                  disabled={isGenerating}
                  className="px-5 py-2.5 rounded-full bg-dark-accent text-dark-on-accent hover:bg-dark-on-surface disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 shadow-sm"
                >
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span className="font-label text-label-md">
                    {isGenerating ? 'Generating…' : 'Generate My Trip'}
                  </span>
                </button>
              </>
            ) : (
              <>
                <button
                  type="button"
                  onClick={() => onStepChange(1)}
                  className="px-4 py-2.5 rounded-full bg-dark-surface-secondary border border-dark-outline-variant hover:border-dark-accent text-dark-on-surface transition-colors inline-flex items-center gap-1.5"
                >
                  <ArrowLeft className="w-4 h-4" aria-hidden="true" />
                  <span className="font-label text-label-md">Back</span>
                </button>
                <button
                  type="button"
                  disabled={isGenerating}
                  onClick={onSkipAndGenerate}
                  className="px-4 py-2.5 rounded-full bg-dark-surface border border-dark-outline-variant hover:border-dark-accent text-dark-on-surface-variant hover:text-dark-on-surface disabled:opacity-60 transition-colors font-label text-label-md"
                >
                  Skip &amp; Generate
                </button>
                <button
                  type="submit"
                  disabled={isGenerating}
                  className="px-5 py-2.5 rounded-full bg-dark-accent text-dark-on-accent hover:bg-dark-on-surface disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 shadow-sm"
                >
                  <Sparkles className="w-4 h-4" aria-hidden="true" />
                  <span className="font-label text-label-md">
                    {isGenerating ? 'Generating…' : 'Generate My Trip'}
                  </span>
                </button>
              </>
            )}
          </div>
        </div>
      </form>
    </section>
  )
}
