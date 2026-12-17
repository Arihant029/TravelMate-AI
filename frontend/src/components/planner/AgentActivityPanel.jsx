import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Route,
  Search,
  Sun,
  Wallet,
} from 'lucide-react'

const STEP_ICONS = {
  research: Search,
  weather: Sun,
  budget: Wallet,
  itinerary: Route,
}

/**
 * Displays actual Gemini backend processing stages cleanly without claiming
 * unimplemented live research or weather API lookups.
 */
export function AgentActivityPanel({
  overallBadge,
  steps,
  activeStepIndex = -1,
  isSimulating = false,
}) {
  return (
    <section
      id="agent-panel"
      aria-label="AI workflow status"
      className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 sm:p-6 shadow-lg flex flex-col gap-4"
    >
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-dark-outline-variant">
        <div className="flex flex-col gap-0.5">
          <span className="font-headline text-title-lg text-dark-on-surface">
            AI Planner Pipeline
          </span>
          <span className="font-body text-body-sm text-dark-on-surface-variant">
            Live backend validation &amp; Gemini synthesis status
          </span>
        </div>
        <span className="font-mono text-label-sm px-3 py-1 rounded-full bg-dark-accent-container border border-dark-accent/35 text-dark-accent whitespace-nowrap">
          {overallBadge}
        </span>
      </div>

      <div className="flex flex-col gap-3">
        {steps.map((step, index) => {
          const Icon = STEP_ICONS[step.id] || Search
          const isRunning =
            step.state === 'running' || (isSimulating && activeStepIndex === index)
          const isDone =
            step.state === 'done' || (isSimulating && activeStepIndex > index)
          const isError = step.state === 'error'

          return (
            <div
              key={step.id}
              className={`p-4 rounded-md bg-dark-surface border transition-colors flex items-start gap-3.5 ${
                isRunning
                  ? 'border-dark-accent'
                  : isError
                    ? 'border-dark-warning'
                    : 'border-dark-outline-variant'
              }`}
            >
              <div
                className={`w-9 h-9 rounded-sm bg-dark-surface-secondary border border-dark-outline-variant flex items-center justify-center shrink-0 ${
                  isError ? 'text-dark-warning' : 'text-dark-accent'
                }`}
              >
                {isRunning ? (
                  <Loader2 className="w-[17px] h-[17px] animate-spin" aria-hidden="true" />
                ) : isError ? (
                  <AlertCircle className="w-[17px] h-[17px]" aria-hidden="true" />
                ) : isDone ? (
                  <CheckCircle2 className="w-[17px] h-[17px]" aria-hidden="true" />
                ) : (
                  <Icon className="w-[17px] h-[17px]" aria-hidden="true" />
                )}
              </div>

              <div className="flex-1 min-w-0 flex flex-col gap-1">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-label text-label-lg text-dark-on-surface">
                    {step.title}
                  </h3>
                  <span
                    className={`font-mono text-label-sm tabular-nums ${
                      isError ? 'text-dark-warning' : 'text-dark-accent'
                    }`}
                  >
                    {isRunning ? 'Running…' : step.status}
                  </span>
                </div>
                <p className="font-body text-body-sm text-dark-on-surface-variant">
                  {step.description}
                </p>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
