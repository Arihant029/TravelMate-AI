import { Compass, PenLine, Sparkles } from 'lucide-react'
import { HOW_IT_WORKS_STEPS } from '../../data/mockHomeData'
import { Button } from '../ui/Button'

const STEP_ICONS = {
  PenLine,
  Sparkles,
  Compass,
}

/**
 * Three-step editorial guide matching the Stitch How It Works strip.
 */
export function HowItWorksSection({ onStartPlanning }) {
  return (
    <section id="how-it-works" className="py-section bg-dark-surface">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-8 xl:px-14 flex flex-col gap-gutter-xl">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
          <div className="flex flex-col gap-2 max-w-2xl">
            <span className="font-label text-label-md text-dark-accent uppercase">
              How It Works
            </span>
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-dark-on-surface text-balance">
              From a single sentence to departure.
            </h2>
          </div>
          <Button
            variant="primary"
            size="lg"
            onClick={onStartPlanning}
            className="self-start md:self-auto"
          >
            Start Planning
          </Button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-gutter-lg items-stretch">
          {HOW_IT_WORKS_STEPS.map((item) => {
            const Icon = STEP_ICONS[item.icon]
            return (
              <div
                key={item.step}
                className="h-full p-gutter-lg rounded-lg bg-dark-surface-card border border-dark-outline-variant flex flex-col gap-4"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-label-sm px-3 py-1 rounded-full bg-dark-accent text-dark-on-accent">
                    {item.step}
                  </span>
                  {Icon && (
                    <Icon className="w-5 h-5 text-dark-accent" aria-hidden="true" />
                  )}
                </div>
                <h3 className="font-headline text-headline-md text-dark-on-surface">
                  {item.title}
                </h3>
                <p className="font-body text-body-md text-dark-on-surface-variant text-pretty">
                  {item.description}
                </p>
              </div>
            )
          })}
        </div>
      </div>
    </section>
  )
}
