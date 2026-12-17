import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  Compass,
  Globe,
  Loader2,
  MapPin,
  Search,
  Sparkles,
  X,
} from 'lucide-react'

import { WorkspaceLayout } from '../components/layout/WorkspaceLayout'
import { ExploreDestinationCard } from '../components/explore/ExploreDestinationCard'
import {
  CURATED_DESTINATIONS,
  EXPLORE_CATEGORIES,
  filterCuratedDestinations,
  slugifyDestination,
} from '../data/exploreCatalog'
import { TRAVEL_MEDIA } from '../data/travelMedia'
import { geocodeDestination } from '../services/geocodingService'

const FEATURED_HERO_DEST = CURATED_DESTINATIONS[1] // Kashmir

export function ExploreDestinationsPage() {
  const navigate = useNavigate()
  const [selectedCategory, setSelectedCategory] = useState('All Destinations')
  const [searchQuery, setSearchQuery] = useState('')
  const [worldwideState, setWorldwideState] = useState({
    forQuery: '',
    status: 'idle', // idle | loading | found | not_found | error
    result: null,
    error: '',
  })
  const searchReqIdRef = useRef(0)

  const filteredDestinations = useMemo(
    () =>
      filterCuratedDestinations({
        category: selectedCategory,
        query: searchQuery,
      }),
    [selectedCategory, searchQuery],
  )

  const trimmedQuery = searchQuery.trim()
  const shouldLookupWorldwide =
    trimmedQuery.length >= 2 && filteredDestinations.length === 0

  useEffect(() => {
    if (!shouldLookupWorldwide) return undefined

    const reqId = ++searchReqIdRef.current
    const controller = new AbortController()

    const timer = setTimeout(async () => {
      try {
        setWorldwideState({
          forQuery: trimmedQuery,
          status: 'loading',
          result: null,
          error: '',
        })
        const geo = await geocodeDestination(trimmedQuery, {
          signal: controller.signal,
        })
        if (searchReqIdRef.current !== reqId || controller.signal.aborted) {
          return
        }
        if (geo.status === 'found') {
          setWorldwideState({
            forQuery: trimmedQuery,
            status: 'found',
            result: geo,
            error: '',
          })
        } else {
          setWorldwideState({
            forQuery: trimmedQuery,
            status: 'not_found',
            result: null,
            error: '',
          })
        }
      } catch (err) {
        if (err?.name === 'AbortError') return
        if (searchReqIdRef.current === reqId) {
          setWorldwideState({
            forQuery: trimmedQuery,
            status: 'error',
            result: null,
            error: err?.message || 'Destination lookup failed.',
          })
        }
      }
    }, 450)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [trimmedQuery, shouldLookupWorldwide])

  const handlePlanTrip = (destination) => {
    const formatted = [destination.name, destination.country]
      .filter(Boolean)
      .join(', ')
    navigate('/planner', {
      state: {
        destinationName: formatted,
        destinationId: destination.plannerPresetId || '',
      },
    })
  }

  const handlePlanWorldwide = (geo) => {
    const formatted = [geo.name, geo.country].filter(Boolean).join(', ')
    navigate('/planner', {
      state: {
        destinationName: formatted,
      },
    })
  }

  const activeWorldwide =
    shouldLookupWorldwide && worldwideState.forQuery === trimmedQuery
      ? worldwideState
      : shouldLookupWorldwide
        ? { status: 'loading', result: null, error: '' }
        : { status: 'idle', result: null, error: '' }

  return (
    <WorkspaceLayout>
      <div className="flex flex-col gap-6">
        {/* Compact Discovery Hero */}
        <section
          aria-label="Destination discovery"
          className="relative rounded-xl overflow-hidden border border-dark-outline-variant shadow-xl min-h-[260px] flex items-end p-5 sm:p-8"
        >
          <img
            src={TRAVEL_MEDIA.heroCoastal.src}
            alt={TRAVEL_MEDIA.heroCoastal.alt}
            className="absolute inset-0 z-0 w-full h-full object-cover"
          />
          <div
            className="absolute inset-0 z-[1] bg-gradient-to-t from-dark-surface via-dark-surface/75 to-dark-surface/30"
            aria-hidden="true"
          />
          <div
            className="absolute inset-0 z-[1] bg-gradient-to-r from-dark-surface/85 via-dark-surface/45 to-transparent"
            aria-hidden="true"
          />

          <div className="relative z-10 w-full flex flex-col lg:flex-row lg:items-end justify-between gap-5">
            <div className="flex flex-col gap-3 max-w-2xl flex-1">
              <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-dark-surface-card/85 border border-dark-outline-variant">
                <Compass className="w-3.5 h-3.5 text-dark-accent" aria-hidden="true" />
                <span className="font-mono text-label-sm text-dark-accent uppercase">
                  Curated &amp; Worldwide Discovery
                </span>
              </div>

              <h1 className="font-display text-display-md-mobile md:text-display-md text-dark-on-surface text-balance">
                Explore Destinations
              </h1>
              <p className="font-body text-body-md text-dark-on-surface-variant text-pretty">
                Browse curated Indian and global escapes, or search any city,
                island, or country worldwide to inspect live weather and plan with
                Gemini AI.
              </p>

              {/* Functional Search Input */}
              <div className="p-1.5 rounded-full bg-dark-surface-card/90 backdrop-blur-xl border border-dark-outline flex items-center gap-2">
                <div className="flex items-center gap-2.5 flex-1 px-3.5 py-1.5 rounded-full bg-dark-surface/90 border border-dark-outline-variant">
                  <Search
                    className="w-4 h-4 text-dark-accent shrink-0"
                    aria-hidden="true"
                  />
                  <label htmlFor="explore-search" className="sr-only">
                    Search destinations by name, country, or category
                  </label>
                  <input
                    id="explore-search"
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search Goa, Kyoto, Paris, or any destination worldwide…"
                    className="w-full bg-transparent border-0 p-0 font-body text-body-md text-dark-on-surface placeholder:text-dark-on-surface-variant focus:ring-0 focus:outline-none"
                  />
                  {searchQuery && (
                    <button
                      type="button"
                      onClick={() => setSearchQuery('')}
                      aria-label="Clear search"
                      className="text-dark-on-surface-variant hover:text-dark-on-surface"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Featured Destination Quick Card */}
            <div className="hidden md:flex flex-col gap-2 p-4 rounded-lg bg-dark-surface-card/90 backdrop-blur-xl border border-dark-outline-variant max-w-xs shrink-0">
              <span className="font-mono text-label-sm text-dark-accent uppercase">
                Featured Escape
              </span>
              <span className="font-headline text-title-lg text-dark-on-surface">
                {FEATURED_HERO_DEST.name}, {FEATURED_HERO_DEST.country}
              </span>
              <span className="font-body text-body-sm text-dark-on-surface-variant line-clamp-2">
                {FEATURED_HERO_DEST.description}
              </span>
              <div className="flex items-center gap-2 pt-1">
                <Link
                  to={`/explore/${FEATURED_HERO_DEST.slug}`}
                  className="px-3 py-1.5 rounded-full bg-dark-surface border border-dark-outline-variant hover:border-dark-accent font-label text-label-sm text-dark-on-surface transition-colors"
                >
                  Explore
                </Link>
                <button
                  type="button"
                  onClick={() => handlePlanTrip(FEATURED_HERO_DEST)}
                  className="px-3.5 py-1.5 rounded-full bg-dark-accent text-dark-on-accent hover:bg-dark-on-surface font-label text-label-sm transition-colors"
                >
                  Plan My Trip
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* Category Filter Pills */}
        <section
          aria-label="Destination categories"
          className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-lg bg-dark-surface-card border border-dark-outline-variant"
        >
          <div className="flex flex-wrap items-center gap-2">
            {EXPLORE_CATEGORIES.map((category) => {
              const active = selectedCategory === category
              return (
                <button
                  key={category}
                  type="button"
                  aria-pressed={active}
                  onClick={() => setSelectedCategory(category)}
                  className={`px-3.5 py-1.5 rounded-full border transition-colors font-label text-label-sm ${
                    active
                      ? 'bg-dark-accent text-dark-on-accent border-dark-accent'
                      : 'bg-dark-surface border-dark-outline-variant text-dark-on-surface-variant hover:text-dark-on-surface'
                  }`}
                >
                  {category}
                </button>
              )
            })}
          </div>

          <span className="font-mono text-label-sm text-dark-on-surface-variant tabular-nums">
            Showing {filteredDestinations.length}{' '}
            {filteredDestinations.length === 1 ? 'destination' : 'destinations'}
          </span>
        </section>

        {/* Worldwide Search Fallback when Curated Filter Has 0 Matches */}
        {shouldLookupWorldwide && (
          <section
            aria-label="Worldwide destination search"
            className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 flex flex-col gap-3"
          >
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-dark-accent" aria-hidden="true" />
              <h2 className="font-headline text-title-lg text-dark-on-surface">
                Worldwide Destination Lookup
              </h2>
            </div>

            {activeWorldwide.status === 'loading' && (
              <div className="flex items-center gap-2 text-dark-on-surface-variant font-body text-body-sm">
                <Loader2 className="w-4 h-4 text-dark-accent animate-spin" />
                <span>Searching Open-Meteo for &ldquo;{trimmedQuery}&rdquo;…</span>
              </div>
            )}

            {activeWorldwide.status === 'found' && activeWorldwide.result && (
              <div className="p-4 rounded-md bg-dark-surface border border-dark-accent/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="flex flex-col gap-1">
                  <span className="font-mono text-label-sm text-dark-accent">
                    Resolved Worldwide Location
                  </span>
                  <h3 className="font-headline text-headline-md text-dark-on-surface">
                    {activeWorldwide.result.displayName}
                  </h3>
                  <span className="font-body text-body-sm text-dark-on-surface-variant inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-dark-accent" />
                    Coordinates: {activeWorldwide.result.latitude.toFixed(2)},{' '}
                    {activeWorldwide.result.longitude.toFixed(2)}
                  </span>
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <Link
                    to={`/explore/${slugifyDestination(activeWorldwide.result.name)}`}
                    state={{
                      customQuery: `${activeWorldwide.result.name}${
                        activeWorldwide.result.country
                          ? `, ${activeWorldwide.result.country}`
                          : ''
                      }`,
                    }}
                    className="px-4 py-2 rounded-full bg-dark-surface-secondary border border-dark-outline-variant hover:border-dark-accent font-label text-label-md text-dark-on-surface transition-colors"
                  >
                    Explore Destination
                  </Link>
                  <button
                    type="button"
                    onClick={() => handlePlanWorldwide(activeWorldwide.result)}
                    className="px-4 py-2 rounded-full bg-dark-accent text-dark-on-accent hover:bg-dark-on-surface transition-colors inline-flex items-center gap-1.5 font-label text-label-md"
                  >
                    <Sparkles className="w-4 h-4" aria-hidden="true" />
                    Plan My Trip
                  </button>
                </div>
              </div>
            )}

            {activeWorldwide.status === 'not_found' && (
              <p className="font-body text-body-sm text-dark-on-surface-variant">
                No matching destinations found for &ldquo;{trimmedQuery}&rdquo;. Try a
                city or country name (for example, &ldquo;Kyoto, Japan&rdquo; or
                &ldquo;Lisbon&rdquo;).
              </p>
            )}

            {activeWorldwide.status === 'error' && (
              <p className="font-body text-body-sm text-dark-warning">
                {activeWorldwide.error}
              </p>
            )}
          </section>
        )}

        {/* Curated Destination Grid */}
        {filteredDestinations.length > 0 && (
          <section
            aria-label="Featured destinations"
            className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4"
          >
            {filteredDestinations.map((dest) => (
              <ExploreDestinationCard
                key={dest.slug}
                destination={dest}
                onPlanTrip={handlePlanTrip}
              />
            ))}
          </section>
        )}
      </div>
    </WorkspaceLayout>
  )
}
