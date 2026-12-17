import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { Compass, MapPin, Sparkles } from 'lucide-react'
import { useDestinationMedia } from '../../hooks/useDestinationMedia'

/**
 * Reusable Explore Destinations card with lazy viewport-triggered Wikimedia
 * image resolution so external requests remain bounded.
 */
export function ExploreDestinationCard({ destination, onPlanTrip }) {
  const cardRef = useRef(null)
  const [inView, setInView] = useState(Boolean(destination.localImage))
  const [imgFailed, setImgFailed] = useState(false)

  useEffect(() => {
    if (inView || !cardRef.current) return undefined

    if (typeof IntersectionObserver === 'undefined') {
      const t = setTimeout(() => setInView(true), 0)
      return () => clearTimeout(t)
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true)
          observer.disconnect()
        }
      },
      { rootMargin: '220px' },
    )

    observer.observe(cardRef.current)
    return () => observer.disconnect()
  }, [inView])

  const query = `${destination.name}, ${destination.country}`
  const media = useDestinationMedia(
    inView && !destination.localImage ? query : '',
    destination.plannerPresetId || '',
  )

  const imageSrc = destination.localImage?.src || media.image
  const imageAlt =
    destination.localImage?.alt ||
    media.imageAlt ||
    `${destination.name}, ${destination.country}`
  const showImage = Boolean(imageSrc) && !imgFailed

  return (
    <article
      ref={cardRef}
      className="group rounded-lg overflow-hidden bg-dark-surface-card border border-dark-outline-variant shadow-md hover:border-dark-accent/60 transition-colors flex flex-col justify-between"
    >
      {/* Top Photography Area */}
      <div className="relative h-48 bg-dark-surface overflow-hidden">
        {showImage ? (
          <img
            src={imageSrc}
            alt={imageAlt}
            loading="lazy"
            decoding="async"
            onError={() => setImgFailed(true)}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full bg-gradient-to-br from-dark-surface-secondary/70 via-dark-surface-card to-dark-accent-container/40 flex items-center justify-center">
            <Compass className="w-9 h-9 text-dark-accent opacity-40" aria-hidden="true" />
          </div>
        )}
        <div
          className="absolute inset-0 bg-gradient-to-t from-dark-surface via-dark-surface/35 to-transparent"
          aria-hidden="true"
        />

        <div className="absolute top-3 left-3 right-3 flex items-center justify-between gap-2">
          <span className="font-mono text-label-sm px-2.5 py-1 rounded-full bg-dark-surface-card/90 border border-dark-outline-variant text-dark-on-surface tabular-nums">
            {destination.recommendedDays}
          </span>
          <span className="font-mono text-label-sm px-2.5 py-1 rounded-full bg-dark-surface-card/90 border border-dark-outline-variant text-dark-accent">
            {destination.bestSeason}
          </span>
        </div>

        <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2">
          <div className="min-w-0">
            <span className="font-label text-label-sm text-dark-accent inline-flex items-center gap-1">
              <MapPin className="w-3 h-3 shrink-0" aria-hidden="true" />
              <span className="truncate">
                {destination.country} · {destination.region}
              </span>
            </span>
            <h3 className="font-headline text-headline-md text-dark-on-surface truncate">
              {destination.name}
            </h3>
          </div>
        </div>
      </div>

      {/* Body Copy, Tags & Actions */}
      <div className="p-4 flex-1 flex flex-col justify-between gap-3">
        <div className="flex flex-col gap-2.5">
          <p className="font-body text-body-sm text-dark-on-surface-variant line-clamp-2 text-pretty">
            {destination.description}
          </p>

          <div className="flex flex-wrap gap-1.5">
            {destination.categories.slice(0, 3).map((cat) => (
              <span
                key={cat}
                className="font-label text-label-sm px-2 py-0.5 rounded-full bg-dark-surface border border-dark-outline-variant text-dark-on-surface-variant"
              >
                {cat}
              </span>
            ))}
          </div>
        </div>

        <div className="pt-3 border-t border-dark-outline-variant flex items-center justify-between gap-2">
          <Link
            to={`/explore/${destination.slug}`}
            className="font-label text-label-md text-dark-on-surface-variant hover:text-dark-accent transition-colors"
          >
            Explore Destination →
          </Link>

          <button
            type="button"
            onClick={() => onPlanTrip(destination)}
            className="px-3.5 py-1.5 rounded-full bg-dark-accent text-dark-on-accent hover:bg-dark-on-surface transition-colors inline-flex items-center gap-1.5 shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="font-label text-label-sm">Plan My Trip</span>
          </button>
        </div>
      </div>
    </article>
  )
}
