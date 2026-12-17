import { Link } from 'react-router-dom'
import { ArrowLeft, Sparkles } from 'lucide-react'
import { WorkspaceLayout } from '../components/layout/WorkspaceLayout'
import { Badge } from '../components/ui/Badge'
import { Card } from '../components/ui/Card'

/**
 * Placeholder route shell for workspace screens scheduled for upcoming phases.
 */
export function ComingSoonPage({ title, eyebrow, description }) {
  return (
    <WorkspaceLayout>
      <div className="flex flex-col gap-gutter-lg py-6">
        <header className="flex flex-col gap-2 pb-4 border-b border-dark-outline-variant">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-dark-accent" aria-hidden="true" />
            <span className="font-mono text-label-sm text-dark-accent uppercase">
              {eyebrow}
            </span>
          </div>
          <h1 className="font-display text-display-md-mobile md:text-display-md text-dark-on-surface">
            {title}
          </h1>
        </header>

        <Card variant="surface" className="p-gutter-lg flex flex-col items-start gap-4 max-w-2xl">
          <Badge tone="accentContainer">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Phase 1 Placeholder Route
          </Badge>
          <p className="font-body text-body-md text-dark-on-surface-variant text-pretty">
            {description}
          </p>
          <Link
            to="/"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-dark-accent text-dark-on-accent font-label text-label-md hover:bg-dark-on-surface transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to Homepage
          </Link>
        </Card>
      </div>
    </WorkspaceLayout>
  )
}
