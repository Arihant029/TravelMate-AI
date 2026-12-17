/**
 * Minimal compass emblem matching the exported Stitch brand mark across all 8 screens.
 */
export function BrandLogo({ size = 'md', showLabel = true }) {
  const boxSize = size === 'sm' ? 'w-8 h-8' : 'w-9 h-9'
  const svgSize = size === 'sm' ? 16 : 18

  return (
    <span className="inline-flex items-center gap-2.5">
      <span
        className={`${boxSize} rounded-full bg-dark-surface-secondary border border-dark-outline-variant text-dark-on-surface flex items-center justify-center shrink-0`}
      >
        <svg
          width={svgSize}
          height={svgSize}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <circle cx="12" cy="12" r="10" />
          <polygon
            points="16.24 7.76 14.12 14.12 7.76 16.24 9.88 9.88 16.24 7.76"
            fill="#79B8A1"
            stroke="#E8E6E1"
          />
        </svg>
      </span>
      {showLabel && (
        <span className="font-headline text-title-lg text-dark-on-surface tracking-tight whitespace-nowrap">
          TravelMate <span className="text-dark-accent">AI</span>
        </span>
      )}
    </span>
  )
}
