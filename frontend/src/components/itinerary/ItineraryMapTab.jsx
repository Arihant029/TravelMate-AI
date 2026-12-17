import { useEffect, useMemo, useRef, useState } from 'react'
import {
  MapContainer,
  Marker,
  Polyline,
  Popup,
  TileLayer,
  useMap,
} from 'react-leaflet'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'
import { Clock, Compass, Loader2, MapPin, Navigation, RefreshCw } from 'lucide-react'
import { formatActivityTimeWindow } from '../../utils/plannerHelpers'
import {
  geocodeActivityLocation,
  getCachedActivityLocation,
} from '../../services/geocodingService'

const SLOT_ORDER = [
  { key: 'morning', label: 'Morning' },
  { key: 'afternoon', label: 'Afternoon' },
  { key: 'evening', label: 'Evening' },
]

function createDestinationIcon() {
  return L.divIcon({
    className: 'tm-dest-marker',
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:#181C20;border:2.5px solid #79B8A1;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(0,0,0,0.45);"><div style="width:8px;height:8px;border-radius:9999px;background:#79B8A1;"></div></div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  })
}

function createNumberedIcon(num, isFocused) {
  const bg = isFocused ? '#E8E6E1' : '#79B8A1'
  const ring = isFocused ? '#79B8A1' : '#181C20'
  return L.divIcon({
    className: 'tm-stop-marker',
    html: `<div style="width:28px;height:28px;border-radius:9999px;background:${bg};color:#181C20;border:2px solid ${ring};font-family:'JetBrains Mono',monospace;font-size:12px;font-weight:700;display:flex;align-items:center;justify-content:center;box-shadow:0 4px 12px rgba(0,0,0,0.45);">${num}</div>`,
    iconSize: [28, 28],
    iconAnchor: [14, 14],
    popupAnchor: [0, -14],
  })
}

/**
 * Handles Leaflet resize invalidation on tab mount, fits bounds to resolved
 * markers, and flies to a clicked activity marker.
 */
function MapViewportController({
  center,
  resolvedPoints,
  focusedPoint,
}) {
  const map = useMap()

  useEffect(() => {
    const timer = setTimeout(() => {
      map.invalidateSize()
    }, 60)
    return () => clearTimeout(timer)
  }, [map])

  useEffect(() => {
    if (focusedPoint) {
      map.flyTo([focusedPoint.latitude, focusedPoint.longitude], 14, {
        duration: 0.6,
      })
      return
    }

    if (resolvedPoints.length > 0) {
      const bounds = L.latLngBounds(
        resolvedPoints.map((pt) => [pt.latitude, pt.longitude]),
      )
      if (center) {
        bounds.extend(center)
      }
      map.fitBounds(bounds, { padding: [36, 36], maxZoom: 14 })
    } else if (center) {
      map.setView(center, 12)
    }
  }, [map, center, resolvedPoints, focusedPoint])

  return null
}

/**
 * Interactive Leaflet + OpenStreetMap itinerary map tab.
 * Lazily geocodes only the active day's attractions with Nominatim rate-limiting
 * and never invents coordinates for unresolved locations.
 */
export function ItineraryMapTab({
  days,
  destinationLabel,
  intel,
}) {
  const [selectedDayIdx, setSelectedDayIdx] = useState(0)
  const [focusedSlotKey, setFocusedSlotKey] = useState('')
  const [poiState, setPoiState] = useState({
    dayKey: '',
    loading: false,
    results: {},
  })

  const [retryNonce, setRetryNonce] = useState(0)
  const markerRefs = useRef({})
  const safeDayIdx =
    selectedDayIdx >= 0 && selectedDayIdx < days.length ? selectedDayIdx : 0
  const activeDay = days[safeDayIdx]

  const activities = useMemo(() => {
    if (!activeDay) return []
    return SLOT_ORDER.map(({ key, label }, index) => {
      const slot = activeDay[key]
      if (!slot) return null
      return {
        slotKey: `${activeDay.dayNumber}-${key}`,
        order: index + 1,
        period: label,
        timeWindow: slot.timeWindow,
        activity: slot.activity,
        attraction: slot.attraction,
      }
    }).filter(Boolean)
  }, [activeDay])

  const destLocation = intel?.location || null
  const dayKey = `${activeDay?.dayNumber || 0}:${destLocation?.displayName || destinationLabel}`

  useEffect(() => {
    if (!destLocation || activities.length === 0) return undefined

    const controller = new AbortController()

    const forceRefreshUnresolved = retryNonce > 0

    // Seed immediately from cache for any already-resolved attractions
    const initialResults = {}
    let needsFetch = false
    for (const item of activities) {
      const cached = getCachedActivityLocation(item.attraction, destLocation)
      if (cached && (!forceRefreshUnresolved || cached.status === 'found')) {
        initialResults[item.slotKey] = cached
      } else {
        needsFetch = true
      }
    }

    const run = async () => {
      const nextResults = { ...initialResults }
      if (!needsFetch) {
        setPoiState({ dayKey, loading: false, results: nextResults })
        return
      }

      setPoiState({ dayKey, loading: true, results: nextResults })

      for (const item of activities) {
        if (controller.signal.aborted) return
        if (nextResults[item.slotKey]) continue

        try {
          const geo = await geocodeActivityLocation(
            item.attraction,
            destLocation,
            {
              signal: controller.signal,
              forceRefresh: forceRefreshUnresolved,
            },
          )
          if (controller.signal.aborted) return
          nextResults[item.slotKey] = geo
          setPoiState({
            dayKey,
            loading: true,
            results: { ...nextResults },
          })
        } catch (err) {
          if (err?.name === 'AbortError') return
          nextResults[item.slotKey] = {
            status: 'unresolved',
            query: item.attraction,
          }
        }
      }

      if (!controller.signal.aborted) {
        setPoiState({
          dayKey,
          loading: false,
          results: { ...nextResults },
        })
      }
    }

    run()
    return () => controller.abort()
  }, [dayKey, destLocation, activities, retryNonce])

  if (intel.status === 'loading') {
    return (
      <div className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-8 flex items-center justify-center gap-3 min-h-[320px]">
        <Loader2 className="w-5 h-5 text-dark-accent animate-spin" aria-hidden="true" />
        <span className="font-body text-body-md text-dark-on-surface-variant">
          Resolving destination coordinates for {destinationLabel}…
        </span>
      </div>
    )
  }

  if (!destLocation) {
    return (
      <div className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-8 flex flex-col items-center justify-center text-center gap-3 min-h-[300px]">
        <Compass className="w-10 h-10 text-dark-accent opacity-60" aria-hidden="true" />
        <h2 className="font-headline text-headline-md text-dark-on-surface">
          Destination coordinates unavailable
        </h2>
        <p className="font-body text-body-md text-dark-on-surface-variant max-w-md">
          Could not resolve map coordinates for &ldquo;{destinationLabel}&rdquo;.
          Verify the destination name in the planner or retry.
        </p>
        {intel.status === 'error' && (
          <button
            type="button"
            onClick={intel.retry}
            className="px-4 py-2 rounded-full bg-dark-accent text-dark-on-accent font-label text-label-md"
          >
            Retry Lookup
          </button>
        )}
      </div>
    )
  }

  const center = [destLocation.latitude, destLocation.longitude]
  const activeResults = poiState.dayKey === dayKey ? poiState.results : {}
  const isResolvingStops = poiState.dayKey === dayKey && poiState.loading

  const resolvedActivities = activities
    .map((item) => {
      const geo = activeResults[item.slotKey]
      if (geo?.status !== 'found') return null
      return { ...item, ...geo }
    })
    .filter(Boolean)

  const focusedPoint =
    resolvedActivities.find((item) => item.slotKey === focusedSlotKey) || null

  const polylinePositions = resolvedActivities.map((item) => [
    item.latitude,
    item.longitude,
  ])

  const handleSelectActivity = (item) => {
    setFocusedSlotKey(item.slotKey)
    const marker = markerRefs.current[item.slotKey]
    if (marker) {
      marker.openPopup()
    }
  }

  return (
    <section
      aria-label="Interactive itinerary map"
      className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-4 sm:p-5 shadow-lg flex flex-col gap-4"
    >
      {/* Day Selector & Resolution Status */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-dark-outline-variant">
        <div
          className="flex flex-wrap items-center gap-2"
          role="tablist"
          aria-label="Map day filter"
        >
          {days.map((day, idx) => {
            const active = idx === safeDayIdx
            return (
              <button
                key={day.dayNumber}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => {
                  setSelectedDayIdx(idx)
                  setFocusedSlotKey('')
                }}
                className={`px-3.5 py-1.5 rounded-full transition-colors font-label text-label-md ${
                  active
                    ? 'bg-dark-accent text-dark-on-accent'
                    : 'bg-dark-surface border border-dark-outline-variant text-dark-on-surface-variant hover:text-dark-on-surface'
                }`}
              >
                Day {String(day.dayNumber).padStart(2, '0')}
              </button>
            )
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 font-mono text-label-sm text-dark-on-surface-variant">
          {isResolvingStops && (
            <Loader2
              className="w-3.5 h-3.5 text-dark-accent animate-spin"
              aria-hidden="true"
            />
          )}
          <span>
            {resolvedActivities.length} / {activities.length} stops pinned
          </span>
          {!isResolvingStops &&
            activities.length > resolvedActivities.length && (
              <button
                type="button"
                onClick={() => setRetryNonce((n) => n + 1)}
                className="px-2.5 py-1 rounded-full bg-dark-surface border border-dark-outline-variant hover:border-dark-accent text-dark-accent transition-colors inline-flex items-center gap-1 font-label text-label-sm"
              >
                <RefreshCw className="w-3 h-3" aria-hidden="true" />
                Retry unresolved
              </button>
            )}
        </div>
      </div>

      {/* Balanced Map (7 cols) + Synchronized Activity List (5 cols) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
        <div className="lg:col-span-7 flex flex-col gap-2">
          <div className="w-full h-[360px] lg:h-[440px] rounded-md overflow-hidden border border-dark-outline-variant bg-dark-surface relative z-0">
            <MapContainer
              center={center}
              zoom={12}
              scrollWheelZoom
              className="w-full h-full"
            >
              <TileLayer
                attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
                url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              />

              <MapViewportController
                center={center}
                resolvedPoints={resolvedActivities}
                focusedPoint={focusedPoint}
              />

              {/* Destination Center Marker */}
              <Marker position={center} icon={createDestinationIcon()}>
                <Popup>
                  <div className="text-sm">
                    <strong>{destLocation.displayName}</strong>
                    <div>Destination center</div>
                  </div>
                </Popup>
              </Marker>

              {/* Indicative Connection Line */}
              {polylinePositions.length >= 2 && (
                <Polyline
                  positions={polylinePositions}
                  pathOptions={{
                    color: '#79B8A1',
                    weight: 2.5,
                    dashArray: '6 6',
                    opacity: 0.85,
                  }}
                />
              )}

              {/* Numbered Activity Markers */}
              {resolvedActivities.map((item) => (
                <Marker
                  key={item.slotKey}
                  position={[item.latitude, item.longitude]}
                  icon={createNumberedIcon(
                    item.order,
                    focusedSlotKey === item.slotKey,
                  )}
                  ref={(el) => {
                    if (el) markerRefs.current[item.slotKey] = el
                  }}
                >
                  <Popup>
                    <div className="text-sm space-y-1">
                      <div className="font-semibold">
                        {item.order}. {item.activity}
                      </div>
                      <div className="text-xs text-gray-600">
                        {item.period} · {formatActivityTimeWindow(item.timeWindow, item.period)}
                      </div>
                      <div className="text-xs">{item.attraction}</div>
                    </div>
                  </Popup>
                </Marker>
              ))}
            </MapContainer>
          </div>

          <p className="font-body text-body-sm text-dark-on-surface-variant flex items-center gap-1.5">
            <Navigation className="w-3.5 h-3.5 text-dark-accent shrink-0" aria-hidden="true" />
            <span>
              Dashed lines indicate itinerary sequence between resolved pins, not
              turn-by-turn navigation routes.
            </span>
          </p>
        </div>

        {/* Synchronized Activity List */}
        <div className="lg:col-span-5 flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <h2 className="font-headline text-title-lg text-dark-on-surface">
              Day {activeDay?.dayNumber} Stops
            </h2>
            <span className="font-mono text-label-sm text-dark-accent">
              {destLocation.name}
            </span>
          </div>

          {activities.map((item) => {
            const geo = activeResults[item.slotKey]
            const isResolved = geo?.status === 'found'
            const isUnresolved = geo?.status === 'unresolved'
            const isFocused = focusedSlotKey === item.slotKey

            return (
              <button
                key={item.slotKey}
                type="button"
                disabled={!isResolved}
                onClick={() => handleSelectActivity(item)}
                className={`p-3.5 rounded-md border text-left transition-colors flex flex-col gap-1.5 ${
                  isFocused
                    ? 'bg-dark-accent-container/70 border-dark-accent'
                    : 'bg-dark-surface border-dark-outline-variant hover:border-dark-accent/60'
                } disabled:opacity-75 disabled:cursor-default`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2">
                    <span className="w-6 h-6 rounded-full bg-dark-accent text-dark-on-accent font-mono text-label-sm flex items-center justify-center shrink-0">
                      {item.order}
                    </span>
                    <span className="font-mono text-label-sm text-dark-accent inline-flex items-center gap-1">
                      <Clock className="w-3 h-3" aria-hidden="true" />
                      {item.period} · {formatActivityTimeWindow(item.timeWindow, item.period)}
                    </span>
                  </span>

                  <span
                    className={`font-mono text-label-sm ${
                      isResolved
                        ? 'text-dark-accent'
                        : isUnresolved
                          ? 'text-dark-warning'
                          : 'text-dark-on-surface-variant'
                    }`}
                  >
                    {isResolved
                      ? 'Pinned'
                      : isUnresolved
                        ? 'Location unresolved'
                        : 'Locating…'}
                  </span>
                </div>

                <span className="font-label text-label-md text-dark-on-surface">
                  {item.activity}
                </span>

                <span className="font-body text-body-sm text-dark-on-surface-variant inline-flex items-center gap-1.5">
                  <MapPin className="w-3.5 h-3.5 text-dark-accent shrink-0" aria-hidden="true" />
                  <span>{item.attraction}</span>
                </span>
              </button>
            )
          })}
        </div>
      </div>
    </section>
  )
}
