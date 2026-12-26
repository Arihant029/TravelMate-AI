import { useEffect, useRef, useState } from 'react'
import {
  AlertCircle,
  Bus,
  Calendar,
  Car,
  Check,
  ExternalLink,
  Loader2,
  LocateFixed,
  MapPin,
  Plane,
  RefreshCw,
  Sparkles,
  TrainFront,
  Users,
} from 'lucide-react'

import { ACCOMMODATION_DETAILS } from '../../data/mockPlannerData'

import {
  calculateTripDays,
  calculateTripNights,
  formatDestinationName,
  formatINR,
  getTodayISO,
} from '../../utils/plannerHelpers'

import {
  buildExploreAttractionCards,
  buildFoodPreferenceCards,
} from '../../utils/exploreFoodOptions'
import { buildStayFareCards } from '../../utils/stayOptions'
import {
  TRANSPORT_TABS,
  buildTransportFareCards,
  getDefaultTransportTab,
} from '../../utils/transportOptions'
import { resolveCityToIata } from '../../utils/iataResolver'
import {
  searchLiveFlightsApi,
  searchLiveHotelsApi,
} from '../../services/liveTravelService'
import { formatRouteDuration } from '../../services/routingService'

const TRANSPORT_ICONS = {
  Train: TrainFront,
  Flight: Plane,
  Bus,
  Cab: Car,
}

function formatFlightTimestamp(isoOrTime) {
  const raw = String(isoOrTime || '').trim()
  if (!raw) return ''
  const parsed = new Date(raw)
  if (!Number.isNaN(parsed.getTime()) && raw.includes('T')) {
    return parsed.toLocaleString('en-IN', {
      day: 'numeric',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    })
  }
  return raw
}

function formatLegSummary(leg) {
  if (!leg) return ''
  const dep = formatFlightTimestamp(leg.departure)
  const arr = formatFlightTimestamp(leg.arrival)
  const route = leg.from && leg.to ? `${leg.from}→${leg.to} ` : ''
  if (dep && arr) return `${route}${dep} – ${arr}`
  return route.trim()
}

/**
 * Single-flow Trip Parameters Form:
 * 1. Trip Essentials (departure, destination, dates, travellers)
 * 2. Stacked Preferences: Transport, Stays, Explore & Food
 * 3. Budget Controls & Generate My Trip Action Bar
 */
export function TripParametersForm({
  form,
  errors,
  isGenerating,
  routeDistanceKm = 550,
  roadRoute = null,
  isExactDistance = false,
  destinationCountryCode = '',
  destinationPreviewImage = '',
  liveBudget = null,
  onFieldChange,
  onSelectTransportCard,
  onSelectStayCard,
  onToggleAttraction,
  onToggleFoodPreference,
  onResetExploreFood,
  onTravellersDelta,
  onSubmit,
}) {
  const [activeTransportTab, setActiveTransportTab] = useState(() =>
    getDefaultTransportTab(form.selectedTransportOption?.tabId || form.transport),
  )
  const [failedStayImages, setFailedStayImages] = useState({})
  const [failedLiveHotelImages, setFailedLiveHotelImages] = useState({})
  const [failedExploreImages, setFailedExploreImages] = useState({})

  const flightSearchKey = `${form.departure}|${form.destination}|${form.startDate}|${form.endDate}|${form.travellers}`
  const [liveFlightState, setLiveFlightState] = useState({
    key: '',
    data: null,
    loading: false,
    error: '',
    quotaExhausted: false,
  })
  const liveFlightReqIdRef = useRef(0)
  const liveFlightAbortRef = useRef(null)

  const liveFlights = liveFlightState.key === flightSearchKey ? liveFlightState.data : null
  const liveFlightLoading = liveFlightState.key === flightSearchKey && liveFlightState.loading
  const liveFlightError = liveFlightState.key === flightSearchKey ? liveFlightState.error : ''
  const liveFlightQuotaExhausted =
    liveFlightState.key === flightSearchKey && liveFlightState.quotaExhausted

  const hotelSearchKey = `${form.destination}|${form.startDate}|${form.endDate}|${form.travellers}`
  const [liveHotelState, setLiveHotelState] = useState({
    key: '',
    data: null,
    loading: false,
    error: '',
    quotaExhausted: false,
  })
  const liveHotelReqIdRef = useRef(0)
  const liveHotelAbortRef = useRef(null)

  const liveHotels = liveHotelState.key === hotelSearchKey ? liveHotelState.data : null
  const liveHotelLoading = liveHotelState.key === hotelSearchKey && liveHotelState.loading
  const liveHotelError = liveHotelState.key === hotelSearchKey ? liveHotelState.error : ''
  const liveHotelQuotaExhausted =
    liveHotelState.key === hotelSearchKey && liveHotelState.quotaExhausted

  const originIata = resolveCityToIata(form.departure)
  const destinationIata = resolveCityToIata(form.destination)

  useEffect(() => {
    liveFlightReqIdRef.current += 1
    if (liveFlightAbortRef.current) {
      liveFlightAbortRef.current.abort()
      liveFlightAbortRef.current = null
    }
  }, [flightSearchKey])

  useEffect(() => {
    liveHotelReqIdRef.current += 1
    if (liveHotelAbortRef.current) {
      liveHotelAbortRef.current.abort()
      liveHotelAbortRef.current = null
    }
  }, [hotelSearchKey])

  useEffect(
    () => () => {
      if (liveFlightAbortRef.current) {
        liveFlightAbortRef.current.abort()
      }
      if (liveHotelAbortRef.current) {
        liveHotelAbortRef.current.abort()
      }
    },
    [],
  )

  const handleSearchLiveFlights = async () => {
    if (!originIata || !destinationIata) {
      setLiveFlightState({
        key: flightSearchKey,
        data: null,
        loading: false,
        error:
          'Enter a supported departure and destination city (e.g. Mumbai, Delhi, Goa) to search live flights.',
        quotaExhausted: false,
      })
      return
    }
    if (!form.startDate) {
      setLiveFlightState({
        key: flightSearchKey,
        data: null,
        loading: false,
        error: 'Select a departure date first.',
        quotaExhausted: false,
      })
      return
    }

    if (liveFlightAbortRef.current) {
      liveFlightAbortRef.current.abort()
    }
    const controller = new AbortController()
    liveFlightAbortRef.current = controller
    const reqId = ++liveFlightReqIdRef.current
    const activeKey = flightSearchKey

    setLiveFlightState({
      key: activeKey,
      data: liveFlights,
      loading: true,
      error: '',
      quotaExhausted: false,
    })

    try {
      const data = await searchLiveFlightsApi(
        {
          origin: originIata,
          destination: destinationIata,
          departureDate: form.startDate,
          ...(form.endDate ? { returnDate: form.endDate } : {}),
          adults: Math.max(1, Number(form.travellers) || 1),
          cabin: 'economy',
          limit: 5,
        },
        { signal: controller.signal },
      )
      if (reqId !== liveFlightReqIdRef.current) return
      setLiveFlightState({
        key: activeKey,
        data,
        loading: false,
        error: '',
        quotaExhausted: false,
      })
    } catch (err) {
      if (err?.name === 'AbortError' || reqId !== liveFlightReqIdRef.current) {
        return
      }
      setLiveFlightState({
        key: activeKey,
        data: null,
        loading: false,
        error:
          err?.message ||
          'Unable to fetch live flights. Showing estimated options instead.',
        quotaExhausted: err?.code === 'LIVE_PROVIDER_QUOTA_EXHAUSTED',
      })
    }
  }

  const handleSearchLiveHotels = async () => {
    const location = String(form.destination || '').trim()
    if (!location) {
      setLiveHotelState({
        key: hotelSearchKey,
        data: null,
        loading: false,
        error: 'Enter a destination first to search live hotels.',
        quotaExhausted: false,
      })
      return
    }
    if (!form.startDate || !form.endDate) {
      setLiveHotelState({
        key: hotelSearchKey,
        data: null,
        loading: false,
        error: 'Select both check-in and check-out dates first.',
        quotaExhausted: false,
      })
      return
    }

    if (liveHotelAbortRef.current) {
      liveHotelAbortRef.current.abort()
    }
    const controller = new AbortController()
    liveHotelAbortRef.current = controller
    const reqId = ++liveHotelReqIdRef.current
    const activeKey = hotelSearchKey

    setLiveHotelState({
      key: activeKey,
      data: liveHotels,
      loading: true,
      error: '',
      quotaExhausted: false,
    })

    try {
      const data = await searchLiveHotelsApi(
        {
          location,
          checkIn: form.startDate,
          checkOut: form.endDate,
          guests: Math.max(1, Number(form.travellers) || 1),
          limit: 5,
        },
        { signal: controller.signal },
      )
      if (reqId !== liveHotelReqIdRef.current) return
      setLiveHotelState({
        key: activeKey,
        data,
        loading: false,
        error: '',
        quotaExhausted: false,
      })
    } catch (err) {
      if (err?.name === 'AbortError' || reqId !== liveHotelReqIdRef.current) {
        return
      }
      setLiveHotelState({
        key: activeKey,
        data: null,
        loading: false,
        error:
          err?.message ||
          'Unable to fetch live hotels. Showing estimated options instead.',
        quotaExhausted: err?.code === 'LIVE_PROVIDER_QUOTA_EXHAUSTED',
      })
    }
  }

  const days = calculateTripDays(form.startDate, form.endDate)
  const nights = calculateTripNights(form.startDate, form.endDate)

  const fareCards = buildTransportFareCards({
    tabId: activeTransportTab,
    distanceKm: routeDistanceKm,
    travellers: form.travellers,
    roundTrip: true,
  })
  const stayCards = buildStayFareCards({
    destination: form.destination,
    countryCode: destinationCountryCode,
    nights,
    travellers: form.travellers,
  })
  const attractionCards = buildExploreAttractionCards({
    destination: form.destination,
    countryCode: destinationCountryCode,
    travellers: form.travellers,
    previewImage: destinationPreviewImage,
  })
  const foodCards = buildFoodPreferenceCards({
    destination: form.destination,
    countryCode: destinationCountryCode,
    days,
    travellers: form.travellers,
  })
  const selectedAttractions = form.selectedExploreChoices?.attractions || []
  const selectedFoods = form.selectedExploreChoices?.foodPreferences || []
  const selectedCardId = form.selectedTransportOption?.id || ''
  const perDayBudget = Math.round(form.budget / days)
  const perTravellerBudget = Math.round(
    form.budget / Math.max(1, form.travellers),
  )
  const destLabel =
    formatDestinationName((form.destination || 'your destination').split(',')[0]) ||
    'Destination'

  const inputClass =
    'w-full bg-transparent border-0 p-0 font-body text-body-md text-dark-on-surface placeholder:text-dark-on-surface-variant focus:ring-0 focus:outline-none'

  const fieldClass = (error) =>
    `flex items-center gap-2.5 px-3 py-2 rounded-sm bg-dark-surface border transition-colors ${
      error
        ? 'border-dark-warning'
        : 'border-dark-outline-variant focus-within:border-dark-accent'
    }`

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-4">
      {/* 1. Trip Essentials */}
      <section
        aria-label="Trip essentials"
        className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-4 sm:p-5 shadow-lg flex flex-col gap-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-dark-outline-variant">
          <h2 className="font-headline text-title-lg text-dark-on-surface">
            Trip Essentials
          </h2>
          <span className="font-mono text-label-sm text-dark-accent tabular-nums">
            {days} {days === 1 ? 'Day' : 'Days'} · {nights}{' '}
            {nights === 1 ? 'Night' : 'Nights'}
          </span>
        </div>

        {/* Departure & Destination */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-dark-on-surface-variant">
              Departure Location
            </span>
            <div className={fieldClass(errors.departure)}>
              <LocateFixed
                className="w-4 h-4 text-dark-on-surface-variant shrink-0"
                aria-hidden="true"
              />
              <input
                type="text"
                value={form.departure}
                onChange={(e) => onFieldChange('departure', e.target.value)}
                onBlur={(e) =>
                  onFieldChange(
                    'departure',
                    formatDestinationName(e.target.value),
                  )
                }
                placeholder="e.g. Bengaluru (BLR)"
                className={inputClass}
              />
            </div>
            {errors.departure && (
              <span role="alert" className="text-body-sm text-dark-warning">
                {errors.departure}
              </span>
            )}
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-dark-on-surface-variant">
              Destination
            </span>
            <div className={fieldClass(errors.destination)}>
              <MapPin
                className="w-4 h-4 text-dark-accent shrink-0"
                aria-hidden="true"
              />
              <input
                type="text"
                value={form.destination}
                onChange={(e) => onFieldChange('destination', e.target.value)}
                onBlur={(e) =>
                  onFieldChange(
                    'destination',
                    formatDestinationName(e.target.value),
                  )
                }
                placeholder="e.g. Goa, India"
                className={inputClass}
              />
            </div>
            {errors.destination && (
              <span role="alert" className="text-body-sm text-dark-warning">
                {errors.destination}
              </span>
            )}
          </label>
        </div>

        {/* Dates & Travellers */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-dark-on-surface-variant">
              Departure Date
            </span>
            <div className={fieldClass(errors.startDate)}>
              <Calendar
                className="w-4 h-4 text-dark-on-surface-variant shrink-0"
                aria-hidden="true"
              />
              <input
                type="date"
                min={getTodayISO()}
                value={form.startDate || ''}
                onChange={(e) => onFieldChange('startDate', e.target.value)}
                className={`${inputClass} [color-scheme:dark]`}
              />
            </div>
            {errors.startDate && (
              <span role="alert" className="text-body-sm text-dark-warning">
                {errors.startDate}
              </span>
            )}
          </label>

          <label className="flex flex-col gap-1">
            <span className="font-label text-label-md text-dark-on-surface-variant">
              Return Date
            </span>
            <div className={fieldClass(errors.endDate)}>
              <Calendar
                className="w-4 h-4 text-dark-on-surface-variant shrink-0"
                aria-hidden="true"
              />
              <input
                type="date"
                min={form.startDate || getTodayISO()}
                value={form.endDate || ''}
                onChange={(e) => onFieldChange('endDate', e.target.value)}
                className={`${inputClass} [color-scheme:dark]`}
              />
            </div>
            {errors.endDate && (
              <span role="alert" className="text-body-sm text-dark-warning">
                {errors.endDate}
              </span>
            )}
          </label>

          <div className="flex flex-col gap-1">
            <span className="font-label text-label-md text-dark-on-surface-variant">
              Travellers
            </span>
            <div className="flex items-center justify-between px-3 py-1.5 rounded-sm bg-dark-surface border border-dark-outline-variant">
              <div className="flex items-center gap-2 min-w-0">
                <Users
                  className="w-4 h-4 text-dark-on-surface-variant shrink-0"
                  aria-hidden="true"
                />
                <span className="font-body text-body-md text-dark-on-surface truncate tabular-nums">
                  {form.travellers}{' '}
                  {form.travellers === 1 ? 'Adult' : 'Adults'}
                </span>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  type="button"
                  aria-label="Decrease travellers"
                  onClick={() => onTravellersDelta(-1)}
                  disabled={form.travellers <= 1}
                  className="w-7 h-7 rounded-sm bg-dark-surface-secondary hover:bg-dark-outline disabled:opacity-40 text-dark-on-surface"
                >
                  −
                </button>
                <button
                  type="button"
                  aria-label="Increase travellers"
                  onClick={() => onTravellersDelta(1)}
                  disabled={form.travellers >= 12}
                  className="w-7 h-7 rounded-sm bg-dark-surface-secondary hover:bg-dark-outline disabled:opacity-40 text-dark-on-surface"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. Stacked Preference Section: Transport */}
      <section
        aria-label="Transport preferences"
        className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-4 sm:p-5 shadow-lg flex flex-col gap-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-dark-outline-variant">
          <div className="flex items-center gap-2">
            <h2 className="font-headline text-title-lg text-dark-on-surface">
              Transport
            </h2>
            <span className="font-mono text-label-sm px-2 py-0.5 rounded-full bg-dark-surface border border-dark-outline-variant text-dark-accent">
              {form.transport}
            </span>
            {activeTransportTab !== 'Flight' && (
              <span className="font-mono text-label-sm px-2 py-0.5 rounded-full bg-dark-surface border border-dark-outline-variant text-dark-on-surface-variant">
                {(activeTransportTab === 'Bus' || activeTransportTab === 'Cab') && roadRoute?.distanceKm
                  ? `Road: ${roadRoute.distanceKm} km · ${formatRouteDuration(roadRoute.durationMinutes)}`
                  : `~${Math.round(routeDistanceKm)} km est.`}
              </span>
            )}
          </div>

          {form.transport !== 'AI Recommended' && (
            <button
              type="button"
              onClick={() => onSelectTransportCard?.(null)}
              className="font-label text-label-sm text-dark-on-surface-variant hover:text-dark-accent transition-colors inline-flex items-center gap-1"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              Use AI Recommended
            </button>
          )}
        </div>

        {/* Transport Mode Tabs */}
        <div
          role="tablist"
          aria-label="Transport modes"
          className="grid grid-cols-4 gap-2"
        >
          {TRANSPORT_TABS.map((tab) => {
            const active = activeTransportTab === tab.id
            const Icon = TRANSPORT_ICONS[tab.id] || TrainFront
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTransportTab(tab.id)}
                className={`px-3 py-2 rounded-sm border transition-colors flex items-center justify-center gap-2 ${
                  active
                    ? 'bg-dark-accent text-dark-on-accent border-dark-accent'
                    : 'bg-dark-surface border-dark-outline-variant text-dark-on-surface-variant hover:text-dark-on-surface'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span className="font-label text-label-md truncate">
                  {tab.label}
                </span>
              </button>
            )
          })}
        </div>

        {/* Live Flight Search Bar (Flight tab only, when enabled) */}
        {activeTransportTab === 'Flight' &&
          import.meta.env?.VITE_ENABLE_LIVE_TRAVEL === 'true' && (
          <div className="space-y-2.5 p-3 rounded-md bg-dark-surface border border-dark-outline-variant">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 flex-wrap">
                <span className="font-label text-label-md text-dark-on-surface">
                  Live Flight Fares
                </span>
                {originIata && destinationIata ? (
                  <span className="px-2 py-0.5 rounded-sm bg-dark-surface-container-high font-label text-label-sm text-dark-accent">
                    {originIata} → {destinationIata}
                  </span>
                ) : (
                  <span className="font-body text-body-xs text-dark-on-surface-variant">
                    IATA route unavailable for current cities
                  </span>
                )}
                {liveFlights?.meta && (
                  <span
                    className={`px-2 py-0.5 rounded-sm font-label text-label-sm ${
                      liveFlights.meta.isLive
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                    }`}
                  >
                    {liveFlights.meta.isLive ? 'Live' : 'Cached'}
                  </span>
                )}
              </div>

              <button
                type="button"
                onClick={handleSearchLiveFlights}
                disabled={liveFlightLoading || !originIata || !destinationIata || !form.startDate}
                className="px-3 py-1.5 rounded-sm bg-dark-accent text-dark-on-accent font-label text-label-sm inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
              >
                {liveFlightLoading ? (
                  <>
                    <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                    Searching...
                  </>
                ) : (
                  <>
                    <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                    Search Live Flights
                  </>
                )}
              </button>
            </div>

            {liveFlightError && (
              <div
                role="alert"
                className={`flex items-start gap-2 p-2.5 rounded-sm border text-body-xs font-body ${
                  liveFlightQuotaExhausted
                    ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                    : 'bg-dark-warning/10 border-dark-warning/30 text-dark-warning'
                }`}
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <span>{liveFlightError}</span>
              </div>
            )}

            {liveFlights?.results?.length > 0 && (
              <div className="flex gap-3 overflow-x-auto pb-1 snap-x">
                {liveFlights.results.map((offer) => {
                  const isSelected = selectedCardId === offer.id
                  const airlineLabel = offer.airlines?.length
                    ? offer.airlines.join(', ')
                    : 'Flight'
                  const firstLeg = offer.legs?.[0]
                  const returnLeg = offer.legs?.[1]
                  const outboundLabel =
                    formatLegSummary(firstLeg) ||
                    `${offer.durationMinutes || 0} min`
                  const returnLabel = formatLegSummary(returnLeg)
                  const stopsLabel =
                    offer.stops === 0
                      ? 'Non-stop'
                      : `${offer.stops} stop${offer.stops > 1 ? 's' : ''}`

                  return (
                    <div
                      key={offer.id}
                      role="button"
                      tabIndex={0}
                      aria-pressed={isSelected}
                      onClick={() =>
                        onSelectTransportCard?.({
                          id: offer.id,
                          tabId: 'Flight',
                          transportLabel: `${airlineLabel} (${stopsLabel})`,
                          isLiveOffer: true,
                          totalPriceINR: offer.priceINR,
                          airlines: offer.airlines,
                          stops: offer.stops,
                          durationMinutes: offer.durationMinutes,
                          carryOnIncluded: offer.carryOnIncluded,
                          legs: offer.legs,
                          bookingUrl: offer.bookingUrl,
                          observedAt: liveFlights?.meta?.observedAt || '',
                          ttlSeconds: liveFlights?.meta?.ttlSeconds ?? 1800,
                          isLive: Boolean(liveFlights?.meta?.isLive),
                          cached: Boolean(liveFlights?.meta?.cached),
                        })
                      }
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          onSelectTransportCard?.({
                            id: offer.id,
                            tabId: 'Flight',
                            transportLabel: `${airlineLabel} (${stopsLabel})`,
                            isLiveOffer: true,
                            totalPriceINR: offer.priceINR,
                            airlines: offer.airlines,
                            stops: offer.stops,
                            durationMinutes: offer.durationMinutes,
                            carryOnIncluded: offer.carryOnIncluded,
                            legs: offer.legs,
                            bookingUrl: offer.bookingUrl,
                            observedAt: liveFlights?.meta?.observedAt || '',
                            ttlSeconds: liveFlights?.meta?.ttlSeconds ?? 1800,
                            isLive: Boolean(liveFlights?.meta?.isLive),
                            cached: Boolean(liveFlights?.meta?.cached),
                          })
                        }
                      }}
                      className={`min-w-[235px] max-w-[255px] shrink-0 snap-start p-3 rounded-md border text-left transition-colors cursor-pointer flex flex-col justify-between gap-2 ${
                        isSelected
                          ? 'bg-dark-accent-container border-dark-accent text-dark-on-surface'
                          : 'bg-dark-surface-container border-dark-outline-variant text-dark-on-surface hover:border-dark-outline'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-label text-label-md truncate">
                            {airlineLabel}
                          </span>
                          <span className="px-1.5 py-0.5 rounded-sm bg-dark-surface text-dark-on-surface-variant font-label text-label-sm shrink-0">
                            {stopsLabel}
                          </span>
                        </div>
                        <p className="font-body text-body-xs text-dark-on-surface-variant truncate">
                          {outboundLabel}
                        </p>
                        {returnLabel && (
                          <p className="font-body text-body-xs text-dark-on-surface-variant truncate">
                            Return: {returnLabel}
                          </p>
                        )}
                        <p className="font-body text-body-xs text-dark-on-surface-variant">
                          {offer.carryOnIncluded ? 'Carry-on included' : 'Check baggage'}
                        </p>
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-dark-outline-variant/60">
                        <div>
                          <p className="font-label text-label-lg text-dark-accent">
                            {offer.priceINR != null ? formatINR(offer.priceINR) : 'Fare N/A'}
                          </p>
                          <p className="font-body text-body-xs text-dark-on-surface-variant">
                            Total INR
                          </p>
                        </div>
                        {offer.bookingUrl && (
                          <a
                            href={offer.bookingUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={(e) => e.stopPropagation()}
                            className="px-2.5 py-1 rounded-sm border border-dark-outline-variant bg-dark-surface text-dark-on-surface hover:border-dark-accent font-label text-label-sm inline-flex items-center gap-1"
                          >
                            Book
                            <ExternalLink className="w-3 h-3" aria-hidden="true" />
                          </a>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}

            {liveFlights?.results?.length === 0 && !liveFlightError && (
              <p className="font-body text-body-xs text-dark-on-surface-variant">
                No live flights found for this route. Showing estimated options below.
              </p>
            )}
          </div>
        )}

        {/* Horizontally Scrollable Fare Cards (Budget -> Premium) */}
        <div className="flex gap-3 overflow-x-auto pb-2 snap-x">
          {fareCards.map((card) => {
            const isSelected = selectedCardId === card.id
            return (
              <button
                key={card.id}
                type="button"
                aria-pressed={isSelected}
                onClick={() => onSelectTransportCard?.(card)}
                className={`min-w-[215px] max-w-[235px] shrink-0 snap-start p-3 rounded-md border text-left transition-colors flex flex-col justify-between gap-2.5 ${
                  isSelected
                    ? 'bg-dark-accent-container border-dark-accent text-dark-on-surface'
                    : 'bg-dark-surface border-dark-outline-variant text-dark-on-surface-variant hover:border-dark-accent/60 hover:text-dark-on-surface'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span
                      className={`font-mono text-[11px] px-2 py-0.5 rounded-full border ${
                        isSelected
                          ? 'bg-dark-accent text-dark-on-accent border-dark-accent'
                          : 'bg-dark-surface-card border-dark-outline-variant text-dark-accent'
                      }`}
                    >
                      {card.tier}
                    </span>
                    {isSelected && (
                      <Check
                        className="w-4 h-4 text-dark-accent shrink-0"
                        aria-hidden="true"
                      />
                    )}
                  </div>
                  <p className="font-label text-label-md text-dark-on-surface">
                    {card.title}
                  </p>
                  <p className="font-body text-[12px] text-dark-on-surface-variant line-clamp-1">
                    {card.subtitle}
                  </p>
                </div>

                <div className="pt-2 border-t border-dark-outline-variant space-y-0.5">
                  <p className="font-mono text-label-md text-dark-accent tabular-nums">
                    {card.unitPriceLabel}
                  </p>
                  <p className="font-body text-[11px] text-dark-on-surface-variant">
                    {card.pricingBasisLabel}
                  </p>
                  {(form.travellers > 1 && card.pricingBasis === 'per_person') ||
                  card.vehiclesNeeded > 1 ? (
                    <p className="font-mono text-[11px] text-dark-on-surface tabular-nums">
                      Group ({form.travellers}): {card.totalPriceLabel}
                    </p>
                  ) : null}
                  {card.officialBookingUrl && (
                    <a
                      href={card.officialBookingUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="mt-1 inline-flex items-center gap-1 font-label text-label-sm text-dark-accent hover:underline"
                    >
                      {card.bookingProviderLabel}
                      <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    </a>
                  )}
                </div>
              </button>
            )
          })}
        </div>

        <p className="font-body text-[12px] text-dark-on-surface-variant">
          {isExactDistance
            ? `Indicative return-trip estimates (~${routeDistanceKm} km one-way · ${form.travellers} ${form.travellers === 1 ? 'adult' : 'adults'}).`
            : `Indicative return-trip estimates (${form.travellers} ${form.travellers === 1 ? 'adult' : 'adults'}).`}{' '}
          Estimates only — not live carrier fares or schedules.
        </p>
      </section>

      {/* 3. Stacked Preference Section: Stays */}
      <section
        aria-label="Stays preferences"
        className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-4 sm:p-5 shadow-lg flex flex-col gap-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-dark-outline-variant">
          <div className="flex items-center gap-2">
            <h2 className="font-headline text-title-lg text-dark-on-surface">
              Stays
            </h2>
            <span className="font-mono text-label-sm px-2 py-0.5 rounded-full bg-dark-surface border border-dark-outline-variant text-dark-accent">
              {form.accommodation}
            </span>
          </div>

          {form.accommodation !== 'AI Recommended' && (
            <button
              type="button"
              onClick={() => onSelectStayCard?.(null)}
              className="font-label text-label-sm text-dark-on-surface-variant hover:text-dark-accent transition-colors inline-flex items-center gap-1"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              Use AI Recommended
            </button>
          )}
        </div>

        {/* Live Hotel Search Bar (when enabled) */}
        {import.meta.env?.VITE_ENABLE_LIVE_TRAVEL === 'true' && (
        <div className="space-y-2.5 p-3 rounded-md bg-dark-surface border border-dark-outline-variant">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="font-label text-label-md text-dark-on-surface">
                Live Hotel Rates
              </span>
              {liveHotels?.meta && (
                <span
                  className={`px-2 py-0.5 rounded-sm font-label text-label-sm ${
                    liveHotels.meta.isLive
                      ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                      : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                  }`}
                >
                  {liveHotels.meta.isLive ? 'Live' : 'Cached'}
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleSearchLiveHotels}
              disabled={
                liveHotelLoading ||
                !String(form.destination || '').trim() ||
                !form.startDate ||
                !form.endDate
              }
              className="px-3 py-1.5 rounded-sm bg-dark-accent text-dark-on-accent font-label text-label-sm inline-flex items-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed hover:opacity-90 transition-opacity"
            >
              {liveHotelLoading ? (
                <>
                  <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                  Searching...
                </>
              ) : (
                <>
                  <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
                  Search Live Hotels
                </>
              )}
            </button>
          </div>

          {liveHotelError && (
            <div
              role="alert"
              className={`flex items-start gap-2 p-2.5 rounded-sm border text-body-xs font-body ${
                liveHotelQuotaExhausted
                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-200'
                  : 'bg-dark-warning/10 border-dark-warning/30 text-dark-warning'
              }`}
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span>{liveHotelError}</span>
            </div>
          )}

          {liveHotels?.results?.length > 0 && (
            <div className="flex gap-3 overflow-x-auto pb-1 snap-x">
              {liveHotels.results.map((offer) => {
                const isSelected =
                  form.selectedStayOption?.id === offer.id &&
                  form.selectedStayOption?.searchKey === hotelSearchKey
                const imgFailed = Boolean(failedLiveHotelImages[offer.id])
                const totalINR =
                  offer.totalPriceINR ??
                  (offer.pricePerNightINR != null
                    ? offer.pricePerNightINR * Math.max(1, nights)
                    : null)

                const selectHotel = () => {
                  onSelectStayCard?.({
                    id: offer.id,
                    name: offer.name,
                    isLiveOffer: true,
                    totalPriceINR: totalINR,
                    pricePerNightINR: offer.pricePerNightINR,
                    address: offer.address,
                    stars: offer.stars,
                    rating: offer.rating,
                    freeCancellation: offer.freeCancellation,
                    imageUrl: offer.imageUrl,
                    bookingUrl: offer.bookingUrl,
                    observedAt: liveHotels?.meta?.observedAt || '',
                    ttlSeconds: liveHotels?.meta?.ttlSeconds ?? 3600,
                    isLive: Boolean(liveHotels?.meta?.isLive),
                    cached: Boolean(liveHotels?.meta?.cached),
                    searchKey: hotelSearchKey,
                  })
                }

                return (
                  <div
                    key={offer.id}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isSelected}
                    onClick={selectHotel}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault()
                        selectHotel()
                      }
                    }}
                    className={`min-w-[240px] max-w-[260px] shrink-0 snap-start rounded-md border overflow-hidden text-left transition-colors cursor-pointer flex flex-col justify-between ${
                      isSelected
                        ? 'bg-dark-accent-container border-dark-accent text-dark-on-surface'
                        : 'bg-dark-surface-container border-dark-outline-variant text-dark-on-surface hover:border-dark-outline'
                    }`}
                  >
                    <div>
                      <div className="relative h-24 w-full bg-dark-surface-secondary overflow-hidden">
                        {offer.imageUrl && !imgFailed ? (
                          <img
                            src={offer.imageUrl}
                            alt={offer.name}
                            loading="lazy"
                            onError={() =>
                              setFailedLiveHotelImages((prev) => ({
                                ...prev,
                                [offer.id]: true,
                              }))
                            }
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <div className="h-full w-full flex items-center justify-center text-body-xs text-dark-on-surface-variant">
                            No photo available
                          </div>
                        )}
                        {offer.freeCancellation && (
                          <span className="absolute top-2 left-2 px-1.5 py-0.5 rounded-sm bg-emerald-950/85 text-emerald-300 font-label text-label-sm">
                            Free cancellation
                          </span>
                        )}
                      </div>

                      <div className="p-2.5 space-y-1">
                        <div className="flex items-start justify-between gap-2">
                          <span className="font-label text-label-md line-clamp-1">
                            {offer.name}
                          </span>
                          {offer.stars != null && (
                            <span className="font-label text-label-sm text-dark-accent shrink-0">
                              {offer.stars}★
                            </span>
                          )}
                        </div>
                        {offer.address && (
                          <p className="font-body text-body-xs text-dark-on-surface-variant truncate">
                            {offer.address}
                          </p>
                        )}
                        {offer.rating != null && (
                          <p className="font-body text-body-xs text-dark-on-surface-variant">
                            Rating: {offer.rating}
                          </p>
                        )}
                      </div>
                    </div>

                    <div className="px-2.5 pb-2.5 pt-1.5 border-t border-dark-outline-variant/60 flex items-center justify-between gap-2">
                      <div>
                        <p className="font-label text-label-lg text-dark-accent">
                          {totalINR != null ? formatINR(totalINR) : 'Check price'}
                        </p>
                        <p className="font-body text-body-xs text-dark-on-surface-variant">
                          {offer.pricePerNightINR != null
                            ? `${formatINR(offer.pricePerNightINR)}/night`
                            : 'Total INR'}
                        </p>
                      </div>
                      {offer.bookingUrl && (
                        <a
                          href={offer.bookingUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={(e) => e.stopPropagation()}
                          className="px-2.5 py-1 rounded-sm border border-dark-outline-variant bg-dark-surface text-dark-on-surface hover:border-dark-accent font-label text-label-sm inline-flex items-center gap-1"
                        >
                          Book
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  </div>
                )
              })}
            </div>
          )}

          {liveHotels?.results?.length === 0 && !liveHotelError && (
            <p className="font-body text-body-xs text-dark-on-surface-variant">
              No live hotels found for these dates. Showing estimated options below.
            </p>
          )}
        </div>
        )}

        {/* Horizontally Scrollable Stay Cards (Hostel -> Resort) */}
        <div className="flex gap-3 overflow-x-auto pb-2 snap-x">
          {stayCards.map((card) => {
            const isLiveStaySelected = Boolean(
              form.selectedStayOption?.isLiveOffer &&
                form.selectedStayOption?.searchKey === hotelSearchKey,
            )
            const active = !isLiveStaySelected && form.accommodation === card.name
            const imgFailed = Boolean(failedStayImages[card.id])
            return (
              <button
                key={card.id}
                type="button"
                aria-pressed={active}
                onClick={() =>
                  onSelectStayCard?.({ name: card.name, isLiveOffer: false })
                }
                className={`min-w-[225px] max-w-[245px] shrink-0 snap-start rounded-md border overflow-hidden text-left transition-colors flex flex-col justify-between ${
                  active
                    ? 'bg-dark-accent-container border-dark-accent text-dark-on-surface'
                    : 'bg-dark-surface border-dark-outline-variant text-dark-on-surface-variant hover:border-dark-accent/60 hover:text-dark-on-surface'
                }`}
              >
                <div>
                  <div className="relative h-24 w-full bg-dark-surface-secondary overflow-hidden">
                    {!imgFailed ? (
                      <img
                        src={card.image}
                        alt={card.imageAlt}
                        loading="lazy"
                        decoding="async"
                        onError={() =>
                          setFailedStayImages((prev) => ({
                            ...prev,
                            [card.id]: true,
                          }))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-dark-surface-secondary to-dark-accent-container/40" />
                    )}
                    <div className="absolute inset-0 bg-gradient-to-t from-dark-surface/85 via-transparent to-transparent" />
                    <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-2">
                      <span
                        className={`font-mono text-[11px] px-2 py-0.5 rounded-full border ${
                          active
                            ? 'bg-dark-accent text-dark-on-accent border-dark-accent'
                            : 'bg-dark-surface-card/90 border-dark-outline-variant text-dark-accent'
                        }`}
                      >
                        {card.tier}
                      </span>
                      {active && (
                        <span className="w-5 h-5 rounded-full bg-dark-accent text-dark-on-accent flex items-center justify-center">
                          <Check className="w-3.5 h-3.5" aria-hidden="true" />
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="p-3 pb-2 space-y-0.5">
                    <p className="font-label text-label-md text-dark-on-surface">
                      {card.name}
                    </p>
                    <p className="font-body text-[12px] text-dark-on-surface-variant line-clamp-1">
                      {ACCOMMODATION_DETAILS[card.name] || card.subtitle}
                    </p>
                  </div>
                </div>

                <div className="px-3 pb-3 pt-2 border-t border-dark-outline-variant space-y-0.5">
                  <p className="font-mono text-label-sm text-dark-accent tabular-nums">
                    {card.nightlyRangeLabel}
                  </p>
                  <p className="font-mono text-[11px] text-dark-on-surface tabular-nums">
                    {card.totalRangeLabel}
                  </p>
                  <p className="font-body text-[11px] text-dark-on-surface-variant">
                    {card.basisLabel}
                  </p>
                </div>
              </button>
            )
          })}
        </div>

        <p className="font-body text-[12px] text-dark-on-surface-variant">
          Indicative stay estimates for {destLabel} ({nights}{' '}
          {nights === 1 ? 'night' : 'nights'} · {form.travellers}{' '}
          {form.travellers === 1 ? 'adult' : 'adults'}). Estimates only — not live
          hotel listings or availability.
        </p>
      </section>

      {/* 4. Stacked Preference Section: Explore & Food */}
      <section
        aria-label="Explore and food preferences"
        className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-4 sm:p-5 shadow-lg flex flex-col gap-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-dark-outline-variant">
          <div className="flex items-center gap-2">
            <h2 className="font-headline text-title-lg text-dark-on-surface">
              Explore &amp; Food
            </h2>
            <span className="font-mono text-label-sm px-2 py-0.5 rounded-full bg-dark-surface border border-dark-outline-variant text-dark-accent">
              {form.interests.length > 0
                ? `${form.interests.length} selected`
                : 'AI Recommended'}
            </span>
          </div>

          {form.interests.length > 0 && (
            <button
              type="button"
              onClick={onResetExploreFood}
              className="font-label text-label-sm text-dark-on-surface-variant hover:text-dark-accent transition-colors inline-flex items-center gap-1"
            >
              <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
              Use AI Recommended
            </button>
          )}
        </div>

        {/* Destination-Specific Attractions (Multi-select) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-dark-on-surface-variant">
              Attractions in {destLabel} (Multi-select)
            </span>
            <span className="font-mono text-[11px] text-dark-on-surface-variant">
              {selectedAttractions.length} selected
            </span>
          </div>

          <div className="flex gap-3 overflow-x-auto pb-2 snap-x">
            {attractionCards.map((card) => {
              const active =
                selectedAttractions.includes(card.title) ||
                form.interests.includes(card.title)
              const imgFailed = Boolean(failedExploreImages[card.id])
              return (
                <button
                  key={card.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onToggleAttraction?.(card.title)}
                  className={`min-w-[225px] max-w-[245px] shrink-0 snap-start rounded-md border overflow-hidden text-left transition-colors flex flex-col justify-between ${
                    active
                      ? 'bg-dark-accent-container border-dark-accent text-dark-on-surface'
                      : 'bg-dark-surface border-dark-outline-variant text-dark-on-surface-variant hover:border-dark-accent/60 hover:text-dark-on-surface'
                  }`}
                >
                  <div>
                    <div className="relative h-24 w-full bg-dark-surface-secondary overflow-hidden">
                      {!imgFailed ? (
                        <img
                          src={card.image}
                          alt={card.title}
                          loading="lazy"
                          decoding="async"
                          onError={() =>
                            setFailedExploreImages((prev) => ({
                              ...prev,
                              [card.id]: true,
                            }))
                          }
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-dark-surface-secondary to-dark-accent-container/40" />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-dark-surface/85 via-transparent to-transparent" />
                      <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-2">
                        <span
                          className={`font-mono text-[11px] px-2 py-0.5 rounded-full border ${
                            active
                              ? 'bg-dark-accent text-dark-on-accent border-dark-accent'
                              : 'bg-dark-surface-card/90 border-dark-outline-variant text-dark-accent'
                          }`}
                        >
                          {card.tier}
                        </span>
                        {active && (
                          <span className="w-5 h-5 rounded-full bg-dark-accent text-dark-on-accent flex items-center justify-center">
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="p-3 pb-2 space-y-0.5">
                      <p className="font-label text-label-md text-dark-on-surface line-clamp-1">
                        {card.title}
                      </p>
                      <p className="font-body text-[12px] text-dark-on-surface-variant line-clamp-1">
                        {card.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="px-3 pb-3 pt-2 border-t border-dark-outline-variant space-y-0.5">
                    <p className="font-mono text-label-sm text-dark-accent tabular-nums">
                      {card.unitCostLabel}
                    </p>
                    {form.travellers > 1 && card.unitMax > 0 && (
                      <p className="font-mono text-[11px] text-dark-on-surface tabular-nums">
                        {card.totalCostLabel}
                      </p>
                    )}
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        {/* Food Preferences (Budget -> Premium) */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="font-label text-label-md text-dark-on-surface-variant">
              Food Preferences (Budget → Premium)
            </span>
            <span className="font-mono text-[11px] text-dark-on-surface-variant">
              {selectedFoods.length} selected
            </span>
          </div>

          <div className="flex gap-3 overflow-x-auto pb-2 snap-x">
            {foodCards.map((card) => {
              const active =
                selectedFoods.includes(card.name) ||
                form.interests.includes(card.name)
              const imgFailed = Boolean(failedExploreImages[card.id])
              return (
                <button
                  key={card.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onToggleFoodPreference?.(card.name)}
                  className={`min-w-[225px] max-w-[245px] shrink-0 snap-start rounded-md border overflow-hidden text-left transition-colors flex flex-col justify-between ${
                    active
                      ? 'bg-dark-accent-container border-dark-accent text-dark-on-surface'
                      : 'bg-dark-surface border-dark-outline-variant text-dark-on-surface-variant hover:border-dark-accent/60 hover:text-dark-on-surface'
                  }`}
                >
                  <div>
                    <div className="relative h-20 w-full bg-dark-surface-secondary overflow-hidden">
                      {!imgFailed ? (
                        <img
                          src={card.image}
                          alt={card.name}
                          loading="lazy"
                          decoding="async"
                          onError={() =>
                            setFailedExploreImages((prev) => ({
                              ...prev,
                              [card.id]: true,
                            }))
                          }
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <div className="w-full h-full bg-gradient-to-br from-dark-surface-secondary to-dark-accent-container/40" />
                      )}
                      <div className="absolute inset-0 bg-gradient-to-t from-dark-surface/85 via-transparent to-transparent" />
                      <div className="absolute top-2 left-2 right-2 flex items-center justify-between gap-2">
                        <span
                          className={`font-mono text-[11px] px-2 py-0.5 rounded-full border ${
                            active
                              ? 'bg-dark-accent text-dark-on-accent border-dark-accent'
                              : 'bg-dark-surface-card/90 border-dark-outline-variant text-dark-accent'
                          }`}
                        >
                          {card.tier}
                        </span>
                        {active && (
                          <span className="w-5 h-5 rounded-full bg-dark-accent text-dark-on-accent flex items-center justify-center">
                            <Check className="w-3.5 h-3.5" aria-hidden="true" />
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="p-3 pb-2 space-y-0.5">
                      <p className="font-label text-label-md text-dark-on-surface line-clamp-1">
                        {card.name}
                      </p>
                      <p className="font-body text-[12px] text-dark-on-surface-variant line-clamp-1">
                        {card.subtitle}
                      </p>
                    </div>
                  </div>

                  <div className="px-3 pb-3 pt-2 border-t border-dark-outline-variant space-y-0.5">
                    <p className="font-mono text-label-sm text-dark-accent tabular-nums">
                      {card.dailyLabel}
                    </p>
                    <p className="font-mono text-[11px] text-dark-on-surface tabular-nums">
                      {card.totalLabel}
                    </p>
                  </div>
                </button>
              )
            })}
          </div>
        </div>

        <p className="font-body text-[12px] text-dark-on-surface-variant">
          Indicative attraction entry &amp; food estimates for {destLabel}.
          Estimates only — not live venue tickets or restaurant prices.
        </p>
      </section>

      {/* 5. Live Budget Breakdown, Slider & Generate Action Bar */}
      <section
        aria-label="Budget and trip generation"
        className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-4 sm:p-5 shadow-lg flex flex-col gap-4"
      >
        {liveBudget && (
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-dark-outline-variant">
              <div>
                <h2 className="font-headline text-title-lg text-dark-on-surface">
                  Live Budget Breakdown
                </h2>
                <p className="font-body text-[12px] text-dark-on-surface-variant">
                  Original target:{' '}
                  <span className="font-mono text-dark-on-surface">
                    {formatINR(liveBudget.originalTargetINR)}
                  </span>{' '}
                  · Estimated total:{' '}
                  <span className="font-mono text-dark-accent">
                    {formatINR(liveBudget.estimatedTotalINR)}
                  </span>
                </p>
              </div>

              <span
                className={`font-mono text-label-sm px-2.5 py-1 rounded-full border tabular-nums ${
                  liveBudget.targetDiffINR <= 0
                    ? 'bg-dark-accent-container/60 border-dark-accent/40 text-dark-accent'
                    : 'bg-dark-warning-container/70 border-dark-warning/40 text-dark-warning'
                }`}
              >
                {liveBudget.targetDiffINR === 0
                  ? 'Exactly on target'
                  : liveBudget.targetDiffINR < 0
                    ? `${formatINR(Math.abs(liveBudget.targetDiffINR))} remaining`
                    : `${formatINR(liveBudget.targetDiffINR)} over target`}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              {liveBudget.categories.map((cat) => (
                <div
                  key={cat.key}
                  className="p-3 rounded-md bg-dark-surface border border-dark-outline-variant flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <p className="font-label text-label-md text-dark-on-surface">
                      {cat.title}
                    </p>
                    <p className="font-body text-[11px] text-dark-on-surface-variant truncate">
                      {cat.detail}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="font-mono text-label-md text-dark-accent tabular-nums">
                      Est. {formatINR(cat.midINR)}
                    </p>
                    <p className="font-mono text-[10px] text-dark-on-surface-variant tabular-nums">
                      {formatINR(cat.minINR)}–{formatINR(cat.maxINR)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        <div className="p-3.5 rounded-md bg-dark-surface border border-dark-outline-variant flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="budget-slider"
              className="font-label text-label-md text-dark-on-surface"
            >
              Trip Budget Slider (INR)
            </label>
            <span className="font-mono text-headline-md text-dark-accent tabular-nums">
              {formatINR(form.budget)}
            </span>
          </div>

          <input
            id="budget-slider"
            type="range"
            min={liveBudget?.sliderMin || 5000}
            max={liveBudget?.sliderMax || 150000}
            step={500}
            value={Math.max(5000, Math.min(1000000, form.budget))}
            onChange={(e) => onFieldChange('budget', Number(e.target.value))}
            className="w-full h-2 rounded-full bg-dark-surface-secondary cursor-pointer"
          />

          <div className="flex items-center justify-between gap-2 text-dark-on-surface-variant">
            <span className="font-mono text-body-sm tabular-nums">
              {formatINR(liveBudget?.sliderMin || 5000)}
            </span>
            <span className="font-body text-body-sm text-center tabular-nums">
              ~{formatINR(perDayBudget)} / day · ~
              {formatINR(perTravellerBudget)} / traveller
            </span>
            <span className="font-mono text-body-sm tabular-nums">
              {formatINR(liveBudget?.sliderMax || 150000)}
            </span>
          </div>
        </div>

        <div className="sticky bottom-3 z-20 rounded-md bg-dark-surface/95 backdrop-blur-xl border border-dark-outline-variant px-3.5 py-3 shadow-xl flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
          <span className="font-body text-body-sm text-dark-on-surface-variant tabular-nums">
            {destLabel} · {days}d/{nights}n · {form.travellers}{' '}
            {form.travellers === 1 ? 'Adult' : 'Adults'} ·{' '}
            {formatINR(form.budget)}
          </span>

          <button
            type="submit"
            disabled={isGenerating}
            className="px-5 py-2.5 rounded-full bg-dark-accent text-dark-on-accent hover:bg-dark-on-surface disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 shadow-sm"
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            <span className="font-label text-label-md">
              {isGenerating ? 'Generating…' : 'Generate My Trip'}
            </span>
          </button>
        </div>
      </section>
    </form>
  )
}

