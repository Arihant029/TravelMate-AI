/**
 * Reusable pill and rounded action button conforming to the Soft Dark Cinematic palette.
 */
const VARIANT_CLASSES = {
  primary:
    'bg-dark-accent text-dark-on-accent hover:bg-dark-on-surface shadow-sm',
  secondary:
    'bg-dark-surface-card border border-dark-outline-variant text-dark-on-surface hover:border-dark-accent',
  ghost:
    'text-dark-on-surface hover:bg-dark-surface-secondary',
  subtle:
    'bg-dark-surface-secondary text-dark-on-surface hover:bg-dark-accent hover:text-dark-on-accent',
}

const SIZE_CLASSES = {
  sm: 'px-3.5 py-1.5 text-label-sm',
  md: 'px-4 py-2 text-label-lg',
  lg: 'px-6 py-3 text-label-lg',
}

export function Button({
  variant = 'primary',
  size = 'md',
  type = 'button',
  className = '',
  children,
  ...props
}) {
  return (
    <button
      type={type}
      className={`rounded-full font-label transition-colors inline-flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dark-accent ${VARIANT_CLASSES[variant]} ${SIZE_CLASSES[size]} ${className}`}
      {...props}
    >
      {children}
    </button>
  )
}
