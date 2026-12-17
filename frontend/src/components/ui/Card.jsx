/**
 * Reusable soft-dark card container with glass and surface variants.
 */
const CARD_VARIANTS = {
  surface: 'bg-dark-surface-card border border-dark-outline-variant shadow-md',
  glass:
    'bg-dark-surface-card/90 backdrop-blur-xl border border-dark-outline-variant shadow-xl',
  nested: 'bg-dark-surface border border-dark-outline-variant',
}

export function Card({ variant = 'surface', className = '', children, ...props }) {
  return (
    <div className={`rounded-lg ${CARD_VARIANTS[variant]} ${className}`} {...props}>
      {children}
    </div>
  )
}
