import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { MapPin, Search, Sparkles, Sun, Wallet } from 'lucide-react'
import {
  HERO_BACKDROP,
  HERO_SUGGESTION_PILLS,
  HERO_WIDGET_PREVIEW,
} from '../../data/mockHomeData'

/**
 * Full-width cinematic hero section with glass AI trip planning bar and floating preview widgets.
 */
export function HeroSection({
  inputRef,
  prompt,
  selectedDestinationId,
  onPromptChange,
}) {
  const navigate = useNavigate()
  const [imgFailed, setImgFailed] = useState(false)

  const handleSubmit = (e) => {
    e.preventDefault()
    const value = prompt.trim() || 'Plan a 3-day trip to Goa under ₹10,000'
    navigate('/planner', {
      state: {
        prompt: value,
        destinationId: selectedDestinationId || undefined,
      },
    })
  }

  const handleSelectSuggestion = (pill) => {
    onPromptChange(pill.prompt, pill.id)
    if (inputRef?.current) {
      inputRef.current.focus()
    }
  }

  return (
    <section className="relative min-h-[620px] lg:min-h-[680px] w-full flex items-end pb-14 pt-28 overflow-hidden bg-dark-surface">
      {!imgFailed && (
        <img
          src={HERO_BACKDROP.image}
          alt={HERO_BACKDROP.alt}
          decoding="async"
          fetchPriority="high"
          onError={() => setImgFailed(true)}
          className="absolute inset-0 z-0 w-full h-full object-cover object-center opacity-90"
        />
      )}
      <div
        className="absolute inset-0 z-[1] bg-gradient-to-t from-dark-surface via-dark-surface/45 to-dark-surface/15"
        aria-hidden="true"
      />
      <div
        className="absolute inset-0 z-[1] bg-gradient-to-r from-dark-surface/75 via-dark-surface/30 to-transparent"
        aria-hidden="true"
      />

      <div className="relative z-10 w-full max-w-[1600px] mx-auto px-4 sm:px-8 xl:px-14 grid grid-cols-1 lg:grid-cols-12 gap-gutter-xl items-end">
        {/* Left 8 Cols: Oversized Headline + Glass AI Search Box */}
        <div className="lg:col-span-8 flex flex-col gap-gutter-lg">
          <div className="inline-flex items-center gap-2 self-start px-3.5 py-1.5 rounded-full bg-dark-surface-card/85 backdrop-blur-md border border-dark-outline-variant">
            <Sparkles className="w-[15px] h-[15px] text-dark-accent" aria-hidden="true" />
            <span className="font-label text-label-md text-dark-on-surface">
              Personal AI Travel Agent
            </span>
          </div>

          <h1 className="font-display text-display-xl-mobile md:text-display-xl text-dark-on-surface text-balance max-w-4xl">
            The world is yours to explore.
          </h1>

          <p className="font-body text-body-lg text-dark-on-surface max-w-2xl text-pretty">
            Your personal AI travel agent. From the first idea to your final
            destination—crafted with live budgets, local routes, and effortless
            adaptations.
          </p>

          {/* Glass-Effect AI Trip Planning Search Box */}
          <form onSubmit={handleSubmit} className="w-full max-w-3xl mt-2 flex flex-col gap-3">
            <div className="p-2 rounded-lg sm:rounded-full bg-dark-surface-card/80 backdrop-blur-2xl border border-dark-outline shadow-2xl flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
              <label htmlFor="hero-prompt" className="sr-only">
                Describe your trip
              </label>
              <div className="flex items-center gap-3 flex-1 px-4 py-2.5 rounded-md sm:rounded-full bg-dark-surface-secondary/90 border border-dark-outline-variant">
                <Search className="w-5 h-5 text-dark-accent shrink-0" aria-hidden="true" />
                <input
                  ref={inputRef}
                  id="hero-prompt"
                  type="text"
                  value={prompt}
                  onChange={(e) => onPromptChange(e.target.value)}
                  placeholder="Plan a 3-day trip to Goa under ₹10,000"
                  className="w-full bg-transparent border-0 p-0 font-body text-body-md text-dark-on-surface placeholder:text-dark-on-surface-variant focus:ring-0 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="px-6 py-3.5 rounded-md sm:rounded-full bg-dark-accent text-dark-on-accent hover:bg-dark-on-surface transition-colors flex items-center justify-center gap-2 shadow-sm shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dark-accent"
              >
                <Sparkles className="w-[17px] h-[17px]" aria-hidden="true" />
                <span className="font-label text-label-lg">Generate My Trip</span>
              </button>
            </div>

            {/* Quick Suggestion Pills */}
            <div className="flex flex-wrap items-center gap-2 px-1">
              <span className="font-body text-body-sm text-dark-on-surface-variant">
                Popular prompts:
              </span>
              {HERO_SUGGESTION_PILLS.map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => handleSelectSuggestion(pill)}
                  className="px-3 py-1 rounded-full bg-dark-surface-card/90 hover:bg-dark-surface-secondary text-dark-on-surface border border-dark-outline-variant transition-colors"
                >
                  <span className="font-body text-body-sm">{pill.label}</span>
                </button>
              ))}
            </div>
          </form>
        </div>

        {/* Right 4 Cols: Soft Dark Floating Preview Cards (Sample Placeholder Data) */}
        <div
          className="lg:col-span-4 hidden lg:flex flex-col gap-gutter-md items-end"
          aria-label="Sample trip widget previews"
        >
          <div className="w-full max-w-sm p-5 rounded-lg bg-dark-surface-card/90 backdrop-blur-xl border border-dark-outline-variant shadow-xl flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-dark-accent">
                <Wallet className="w-4 h-4" aria-hidden="true" />
                <span className="font-label text-label-sm uppercase">Smart Budget</span>
              </div>
              <span className="font-mono text-label-sm text-dark-on-accent bg-dark-accent px-2.5 py-0.5 rounded-full tabular-nums">
                {HERO_WIDGET_PREVIEW.budget.status}
              </span>
            </div>
            <div className="flex items-baseline justify-between">
              <span className="font-headline text-headline-md text-dark-on-surface tabular-nums">
                {HERO_WIDGET_PREVIEW.budget.amount}
              </span>
              <span className="font-body text-body-sm text-dark-on-surface-variant tabular-nums">
                {HERO_WIDGET_PREVIEW.budget.subtitle}
              </span>
            </div>
          </div>

          <div className="w-full max-w-sm grid grid-cols-2 gap-gutter-md">
            <div className="p-4 rounded-lg bg-dark-surface-card/90 backdrop-blur-xl border border-dark-outline-variant shadow-xl flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <Sun className="w-[18px] h-[18px] text-dark-accent" aria-hidden="true" />
                <span className="font-mono text-label-sm text-dark-accent tabular-nums">
                  {HERO_WIDGET_PREVIEW.weather.temp}
                </span>
              </div>
              <span className="font-label text-label-md text-dark-on-surface">
                {HERO_WIDGET_PREVIEW.weather.title}
              </span>
              <span className="font-body text-body-sm text-dark-on-surface-variant">
                {HERO_WIDGET_PREVIEW.weather.subtitle}
              </span>
            </div>

            <div className="p-4 rounded-lg bg-dark-surface-card/90 backdrop-blur-xl border border-dark-outline-variant shadow-xl flex flex-col gap-1.5">
              <div className="flex items-center justify-between text-dark-accent">
                <MapPin className="w-[18px] h-[18px]" aria-hidden="true" />
                <span className="font-label text-label-sm text-dark-accent">
                  {HERO_WIDGET_PREVIEW.pick.badge}
                </span>
              </div>
              <span className="font-label text-label-md text-dark-on-surface">
                {HERO_WIDGET_PREVIEW.pick.title}
              </span>
              <span className="font-body text-body-sm text-dark-on-surface-variant">
                {HERO_WIDGET_PREVIEW.pick.subtitle}
              </span>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
