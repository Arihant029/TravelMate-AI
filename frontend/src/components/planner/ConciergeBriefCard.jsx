import { Search, Sparkles } from 'lucide-react'
import { PLANNER_PRESETS, QUICK_PRESET_KEYS } from '../../data/mockPlannerData'

/**
 * Compact AI Travel Concierge card with natural-language prompt input,
 * quick presets, and concise assistant feedback.
 */
export function ConciergeBriefCard({
  prompt,
  onPromptChange,
  conciergeReply,
  activePresetId,
  onSelectPreset,
  error,
}) {
  return (
    <section
      aria-label="Conversational AI travel assistant"
      className="rounded-lg bg-dark-surface-card/90 backdrop-blur-xl border border-dark-outline-variant p-4 sm:p-5 shadow-lg flex flex-col gap-3"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="w-7 h-7 rounded-full bg-dark-accent-container border border-dark-accent/35 text-dark-accent flex items-center justify-center shrink-0">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          </div>
          <span className="font-headline text-title-lg text-dark-on-surface">
            TravelMate Concierge
          </span>
        </div>
        <span className="font-body text-body-sm text-dark-on-surface-variant">
          Natural language brief · Gemini AI
        </span>
      </div>

      {/* Compact Prompt Input */}
      <div className="flex flex-col gap-1">
        <div
          className={`flex items-center gap-2.5 px-3.5 py-2 rounded-md bg-dark-surface-secondary/80 border transition-colors ${
            error
              ? 'border-dark-warning'
              : 'border-dark-outline focus-within:border-dark-accent'
          }`}
        >
          <Search className="w-4 h-4 text-dark-accent shrink-0" aria-hidden="true" />
          <label htmlFor="assistant-prompt" className="sr-only">
            Describe your trip idea
          </label>
          <input
            id="assistant-prompt"
            type="text"
            value={prompt}
            onChange={(e) => onPromptChange(e.target.value)}
            placeholder="Describe your trip in plain language..."
            className="w-full bg-transparent border-0 p-0 font-body text-body-md text-dark-on-surface placeholder:text-dark-on-surface-variant focus:ring-0 focus:outline-none"
          />
        </div>
        {error && (
          <p role="alert" className="font-body text-body-sm text-dark-warning">
            {error}
          </p>
        )}
      </div>

      {/* Suggested Travel Prompts + Concierge Status */}
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="font-body text-body-sm text-dark-on-surface-variant mr-1">
          Presets:
        </span>
        {QUICK_PRESET_KEYS.map((key) => {
          const preset = PLANNER_PRESETS[key]
          const isActive = activePresetId === key
          return (
            <button
              key={key}
              type="button"
              onClick={() => onSelectPreset(key)}
              className={`px-2.5 py-1 rounded-full border transition-colors ${
                isActive
                  ? 'bg-dark-accent-container border-dark-accent text-dark-accent'
                  : 'bg-dark-surface-secondary hover:bg-dark-accent-container hover:text-dark-accent border-dark-outline-variant text-dark-on-surface'
              }`}
            >
              <span className="font-body text-body-sm">{preset.chipLabel}</span>
            </button>
          )
        })}
      </div>

      <p className="font-body text-body-sm text-dark-on-surface-variant px-3 py-2 rounded-sm bg-dark-surface border border-dark-outline-variant text-pretty">
        {conciergeReply}
      </p>
    </section>
  )
}
