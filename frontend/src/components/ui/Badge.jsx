/**
 * Reusable pill badge for status labels, mono metrics, and accent indicators.
 */
const TONE_CLASSES = {
  accent: 'bg-dark-accent text-dark-on-accent font-mono',
  accentContainer:
    'bg-dark-accent-container border border-dark-accent/35 text-dark-accent font-mono',
  surface:
    'bg-dark-surface-card/90 border border-dark-outline-variant text-dark-on-surface font-mono',
  muted:
    'bg-dark-surface-card border border-dark-outline-variant text-dark-on-surface-variant font-mono',
  warning:
    'bg-dark-warning-container border border-dark-warning/40 text-dark-warning font-mono',
}

export function Badge({ tone = 'surface', className = '', children }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-label-sm tabular-nums ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  )
}
