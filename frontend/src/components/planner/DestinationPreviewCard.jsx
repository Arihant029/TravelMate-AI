import { useState } from 'react'
import { Compass, ExternalLink, Loader2 } from 'lucide-react'

/**
 * Dynamic destination preview card supporting:
 * - Local photographs for supported Stitch destinations
 * - Worldwide Wikimedia photographs with attribution metadata
 * - Loading shimmer state while fetching
 * - Visually consistent neutral dark travel placeholder when unavailable
 */
export function DestinationPreviewCard({ preview }) {
  const [failedSrc, setFailedSrc] = useState('')
  const showImage = Boolean(preview.image) && failedSrc !== preview.image

  return (
    <section
      aria-label="Destination preview"
      className="relative rounded-lg overflow-hidden border border-dark-outline-variant bg-dark-surface-card shadow-xl min-h-[200px] flex flex-col justify-between"
    >
      {showImage ? (
        <>
          <img
            key={preview.image}
            src={preview.image}
            alt={preview.imageAlt || `${preview.title} travel preview`}
            decoding="async"
            onError={() => setFailedSrc(preview.image)}
            className="absolute inset-0 z-0 w-full h-full object-cover"
          />
          <div
            className="absolute inset-0 z-[1] bg-gradient-to-t from-dark-surface via-dark-surface/65 to-dark-surface/20"
            aria-hidden="true"
          />
        </>
      ) : (
        <div
          className="absolute inset-0 z-0 bg-gradient-to-br from-dark-surface-secondary/70 via-dark-surface-card to-dark-accent-container/40 flex items-center justify-center"
          aria-hidden="true"
        >
          <div className="flex flex-col items-center gap-2 opacity-30">
            {preview.isLoading ? (
              <Loader2 className="w-10 h-10 text-dark-accent animate-spin" />
            ) : (
              <Compass className="w-12 h-12 text-dark-accent" />
            )}
          </div>
        </div>
      )}

      {/* Top Badges */}
      <div className="relative z-10 p-4 flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-label-sm px-3 py-1 rounded-full bg-dark-surface-card/90 border border-dark-outline-variant text-dark-on-surface inline-flex items-center gap-1.5">
          {preview.isLoading && (
            <Loader2 className="w-3 h-3 text-dark-accent animate-spin" aria-hidden="true" />
          )}
          {preview.season}
        </span>
      </div>

      {/* Bottom Copy + Attribution */}
      <div className="relative z-10 p-4 flex flex-col gap-1">
        <span className="font-label text-label-sm text-dark-accent">
          {preview.region}
        </span>
        <h2 className="font-headline text-headline-md text-dark-on-surface">
          {preview.title}
        </h2>
        <p className="font-body text-body-sm text-dark-on-surface-variant text-pretty line-clamp-2">
          {preview.caption}
        </p>

        {showImage && preview.attribution && (
          <div className="pt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-body-sm text-dark-on-surface-variant/85">
            <span className="font-body">
              Photo: {preview.attribution.artist} ({preview.attribution.license})
            </span>
            {preview.attribution.sourceUrl && (
              <a
                href={preview.attribution.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-dark-accent hover:text-dark-on-surface transition-colors"
              >
                <span>Source</span>
                <ExternalLink className="w-3 h-3" aria-hidden="true" />
              </a>
            )}
          </div>
        )}
      </div>
    </section>
  )
}
