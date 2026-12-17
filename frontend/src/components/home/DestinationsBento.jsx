import { ArrowUpRight } from 'lucide-react'
import { BENTO_DESTINATIONS } from '../../data/mockHomeData'

/**
 * Asymmetrical Bento-Grid destination showcase.
 * Clicking any card pre-fills the hero AI prompt with that destination's sample prompt.
 */
export function DestinationsBento({ onSelectDestination }) {
  const handleCardClick = (e, dest) => {
    e.preventDefault()
    onSelectDestination(dest.prompt, dest.id)
  }

  return (
    <section id="destinations" className="py-section bg-dark-surface">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-8 xl:px-14 flex flex-col gap-gutter-xl">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-gutter-md">
          <div className="flex flex-col gap-2 max-w-2xl">
            <span className="font-label text-label-md text-dark-accent uppercase">
              Curated Destinations
            </span>
            <h2 className="font-headline text-headline-lg-mobile md:text-headline-lg text-dark-on-surface text-balance">
              Iconic landscapes, priced and paced by AI.
            </h2>
          </div>
          <p className="font-body text-body-md text-dark-on-surface-variant max-w-md text-pretty">
            Select any destination to pre-fill your planner with realistic cost
            guardrails and seasonal highlights.
          </p>
        </div>

        {/* Asymmetrical Bento Grid */}
        <div className="grid grid-cols-1 md:grid-cols-6 lg:grid-cols-12 gap-gutter-md">
          {BENTO_DESTINATIONS.map((dest) => (
            <a
              key={dest.id}
              href="#top"
              onClick={(e) => handleCardClick(e, dest)}
              className={`group relative ${dest.gridClass} rounded-lg overflow-hidden border border-dark-outline-variant bg-dark-surface-card shadow-md hover:border-dark-accent/60 transition-all duration-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dark-accent`}
            >
              <img
                src={dest.image}
                alt={dest.alt}
                loading="lazy"
                decoding="async"
                className="absolute inset-0 w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
              />
              <div
                className={`absolute inset-0 bg-gradient-to-t from-dark-surface/90 ${
                  dest.compact ? 'via-dark-surface/25' : 'via-dark-surface/30'
                } to-transparent`}
                aria-hidden="true"
              />

              <div
                className={`relative z-10 h-full ${
                  dest.compact ? 'p-5' : 'p-gutter-lg'
                } flex flex-col justify-between`}
              >
                {dest.compact ? (
                  <span className="self-start font-mono text-label-sm px-3 py-1 rounded-full bg-dark-surface-card/90 border border-dark-outline-variant text-dark-on-surface tabular-nums">
                    {dest.priceBadge}
                  </span>
                ) : (
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-label-sm px-3.5 py-1.5 rounded-full bg-dark-surface-card/90 border border-dark-outline-variant text-dark-on-surface tabular-nums">
                      {dest.priceBadge}
                    </span>
                    <span
                      className={`${
                        dest.featured ? 'w-10 h-10' : 'w-9 h-9'
                      } rounded-full bg-dark-surface-card/80 border border-dark-outline-variant text-dark-on-surface flex items-center justify-center group-hover:bg-dark-accent group-hover:text-dark-on-accent transition-colors`}
                    >
                      <ArrowUpRight
                        className={dest.featured ? 'w-[18px] h-[18px]' : 'w-4 h-4'}
                        aria-hidden="true"
                      />
                    </span>
                  </div>
                )}

                <div
                  className={`flex flex-col ${
                    dest.featured ? 'gap-1.5 max-w-lg' : 'gap-1'
                  }`}
                >
                  {dest.eyebrow && (
                    <span className="font-label text-label-md text-dark-accent">
                      {dest.eyebrow}
                    </span>
                  )}
                  <h3
                    className={`font-headline ${
                      dest.featured
                        ? 'text-headline-lg-mobile md:text-headline-lg'
                        : 'text-headline-md'
                    } text-dark-on-surface`}
                  >
                    {dest.name}
                  </h3>
                  <p
                    className={`font-body ${
                      dest.compact ? 'text-body-sm' : 'text-body-md'
                    } text-dark-on-surface-variant`}
                  >
                    {dest.description}
                  </p>
                </div>
              </div>
            </a>
          ))}
        </div>
      </div>
    </section>
  )
}
