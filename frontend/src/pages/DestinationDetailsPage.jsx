import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import {
  ArrowLeft,
  BookOpen,
  CheckCircle2,
  Compass,
  ExternalLink,
  Loader2,
  MapPin,
  Sparkles,
} from 'lucide-react'

import { WorkspaceLayout } from '../components/layout/WorkspaceLayout'
import { WeatherSummaryCard } from '../components/weather/WeatherSummaryCard'
import { getDestinationBySlug } from '../data/exploreCatalog'
import { useDestinationMedia } from '../hooks/useDestinationMedia'
import { useDestinationIntelligence } from '../hooks/useDestinationIntelligence'
import { fetchDestinationResearch } from '../services/destinationResearchService'
import { formatDestinationName } from '../utils/plannerHelpers'

function createPinIcon() {
  return L.divIcon({
    className: 'tm-dest-marker',
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:#181C20;border:2.5px solid #79B8A1;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(0,0,0,0.45);"><div style="width:8px;height:8px;border-radius:9999px;background:#79B8A1;"></div></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  })
}

export function DestinationDetailsPage() {
  const { destinationSlug } = useParams()
  const location = useLocation()
  const navigate = useNavigate()

  const curated = getDestinationBySlug(destinationSlug)
  const fallbackName = formatDestinationName(
    location.state?.customQuery ||
      String(destinationSlug || '').replace(/-/g, ' '),
  )

  const displayName = curated
    ? `${curated.name}, ${curated.country}`
    : fallbackName
  const shortName = curated ? curated.name : fallbackName

  const media = useDestinationMedia(
    displayName,
    curated?.plannerPresetId || '',
  )
  const intel = useDestinationIntelligence(displayName)

  const [research, setResearch] = useState({
    forQuery: '',
    status: 'loading',
    data: null,
  })

  useEffect(() => {
    if (!displayName) return undefined
    const controller = new AbortController()

    const load = async () => {
      try {
        const res = await fetchDestinationResearch(displayName, {
          signal: controller.signal,
        })
        if (!controller.signal.aborted) {
          setResearch({ forQuery: displayName, status: res.status, data: res })
        }
      } catch (err) {
        if (err?.name === 'AbortError') return
        setResearch({ forQuery: displayName, status: 'error', data: null })
      }
    }

    load()
    return () => controller.abort()
  }, [displayName])

  const activeResearch =
    research.forQuery === displayName
      ? research
      : { status: 'loading', data: null }

  const handlePlanTrip = () => {
    navigate('/planner', {
      state: {
        destinationName: displayName,
        destinationId: curated?.plannerPresetId || '',
      },
    })
  }

  return (
    <WorkspaceLayout>
      <div className="flex flex-col gap-5">
        {/* Top Back + Plan Action */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/explore"
            className="inline-flex items-center gap-2 font-label text-label-md text-dark-on-surface-variant hover:text-dark-accent transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            <span>Back to Explore Destinations</span>
          </Link>

          <button
            type="button"
            onClick={handlePlanTrip}
            className="px-5 py-2.5 rounded-full bg-dark-accent text-dark-on-accent hover:bg-dark-on-surface transition-colors inline-flex items-center gap-2 shadow-sm"
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span className="font-label text-label-md">Plan My Trip</span>
          </button>
        </div>

        {/* Hero Photography Banner */}
        <section className="relative rounded-xl overflow-hidden border border-dark-outline-variant bg-dark-surface-card shadow-xl min-h-[300px] flex flex-col justify-between">
          {media.image ? (
            <>
              <img
                src={media.image}
                alt={media.imageAlt || displayName}
                decoding="async"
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
              <Compass className="w-12 h-12 text-dark-accent opacity-35" />
            </div>
          )}

          <div className="relative z-10 p-5 flex flex-wrap items-center justify-between gap-2">
            {curated ? (
              <span className="font-mono text-label-sm px-3 py-1 rounded-full bg-dark-surface-card/90 border border-dark-outline-variant text-dark-on-surface">
                Recommended: {curated.recommendedDays} · Best {curated.bestSeason}
              </span>
            ) : (
              <span className="font-mono text-label-sm px-3 py-1 rounded-full bg-dark-surface-card/90 border border-dark-outline-variant text-dark-accent">
                Worldwide Destination
              </span>
            )}
          </div>

          <div className="relative z-10 p-6 flex flex-col gap-1.5">
            <span className="font-label text-label-md text-dark-accent inline-flex items-center gap-1.5">
              <MapPin className="w-4 h-4" aria-hidden="true" />
              {curated
                ? `${curated.country} · ${curated.region}`
                : intel.location?.displayName || displayName}
            </span>
            <h1 className="font-display text-display-md-mobile md:text-display-md text-dark-on-surface">
              {shortName}
            </h1>
            {media.image && media.attribution && (
              <div className="flex flex-wrap items-center gap-2 text-body-sm text-dark-on-surface-variant">
                <span>
                  Photo: {media.attribution.artist} ({media.attribution.license})
                </span>
                {media.attribution.sourceUrl && (
                  <a
                    href={media.attribution.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-dark-accent hover:text-dark-on-surface"
                  >
                    Source <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                )}
              </div>
            )}
          </div>
        </section>

        {/* Main Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Left 7 Cols: Overview, Wikipedia Research & Highlights */}
          <div className="lg:col-span-7 flex flex-col gap-5">
            <section className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-dark-outline-variant">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-dark-accent" aria-hidden="true" />
                  <h2 className="font-headline text-title-lg text-dark-on-surface">
                    Destination Overview &amp; Geography
                  </h2>
                </div>
                {activeResearch.status === 'found' && (
                  <a
                    href={activeResearch.data.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-mono text-label-sm text-dark-accent hover:text-dark-on-surface inline-flex items-center gap-1"
                  >
                    Wikipedia <ExternalLink className="w-3 h-3" aria-hidden="true" />
                  </a>
                )}
              </div>

              {curated && (
                <p className="font-body text-body-md text-dark-on-surface text-pretty">
                  {curated.description}
                </p>
              )}

              {activeResearch.status === 'loading' && (
                <div className="flex items-center gap-2 text-dark-on-surface-variant font-body text-body-sm">
                  <Loader2 className="w-4 h-4 text-dark-accent animate-spin" />
                  <span>Loading destination overview from Wikipedia…</span>
                </div>
              )}

              {activeResearch.status === 'found' && (
                <p className="font-body text-body-md text-dark-on-surface-variant text-pretty">
                  {activeResearch.data.overview}
                </p>
              )}

              {(activeResearch.status === 'not_found' ||
                activeResearch.status === 'error') &&
                !curated && (
                  <p className="font-body text-body-sm text-dark-on-surface-variant">
                    Detailed encyclopedic summary is not available for this
                    destination right now. You can still plan an itinerary with
                    Gemini AI using Plan My Trip.
                  </p>
                )}
            </section>

            {curated?.highlights?.length > 0 && (
              <section className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 flex flex-col gap-3">
                <h2 className="font-headline text-title-lg text-dark-on-surface">
                  Main Travel Highlights
                </h2>
                <ul className="flex flex-col gap-2">
                  {curated.highlights.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2 font-body text-body-md text-dark-on-surface-variant"
                    >
                      <CheckCircle2
                        className="w-4 h-4 text-dark-accent shrink-0 mt-1"
                        aria-hidden="true"
                      />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </div>

          {/* Right 5 Cols: Live Weather + Location Map */}
          <div className="lg:col-span-5 flex flex-col gap-5">
            <WeatherSummaryCard intel={intel} mode="compact" />

            <section className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-4 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2">
                <h2 className="font-headline text-title-lg text-dark-on-surface">
                  Destination Location
                </h2>
                {intel.location && (
                  <span className="font-mono text-label-sm text-dark-accent tabular-nums">
                    {intel.location.latitude.toFixed(2)},{' '}
                    {intel.location.longitude.toFixed(2)}
                  </span>
                )}
              </div>

              {intel.location ? (
                <div className="w-full h-64 rounded-md overflow-hidden border border-dark-outline-variant bg-dark-surface relative z-0">
                  <MapContainer
                    key={`${intel.location.latitude},${intel.location.longitude}`}
                    center={[
                      intel.location.latitude,
                      intel.location.longitude,
                    ]}
                    zoom={10}
                    scrollWheelZoom={false}
                    className="w-full h-full"
                  >
                    <TileLayer
                      attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                      url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                    />
                    <Marker
                      position={[
                        intel.location.latitude,
                        intel.location.longitude,
                      ]}
                      icon={createPinIcon()}
                    >
                      <Popup>{intel.location.displayName}</Popup>
                    </Marker>
                  </MapContainer>
                </div>
              ) : (
                <div className="h-44 rounded-md bg-dark-surface border border-dark-outline-variant flex items-center justify-center p-4 text-center">
                  <span className="font-body text-body-sm text-dark-on-surface-variant">
                    {intel.status === 'loading'
                      ? 'Resolving coordinates…'
                      : 'Map coordinates unavailable for this destination.'}
                  </span>
                </div>
              )}
            </section>
          </div>
        </div>
      </div>
    </WorkspaceLayout>
  )
}
