import { useEffect, useMemo, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  AlertTriangle,
  ArrowLeft,
  BedDouble,
  Bookmark,
  Car,
  Check,
  CheckCircle2,
  Clock,
  Compass,
  ExternalLink,
  Info,
  Lightbulb,
  Loader2,
  MapPin,
  Pencil,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  Utensils,
  Wallet,
} from 'lucide-react'
import {
  Bar,
  BarChart,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'

import { WorkspaceLayout } from '../components/layout/WorkspaceLayout'
import { ToastBanner } from '../components/ui/ToastBanner'
import { useAuth } from '../hooks/useAuth'
import { useDestinationMedia } from '../hooks/useDestinationMedia'
import { useDestinationIntelligence } from '../hooks/useDestinationIntelligence'
import { WeatherSummaryCard } from '../components/weather/WeatherSummaryCard'
import { WeatherAdvisoryCard } from '../components/weather/WeatherAdvisoryCard'
import { ItineraryMapTab } from '../components/itinerary/ItineraryMapTab'
import { generateTripItinerary } from '../services/tripApiService'
import { saveTrip } from '../services/tripStorageService'
import {
  buildPlannerRequestPayload,
  formatActivityTimeWindow,
  formatDateRangeLabel,
  formatINR,
} from '../utils/plannerHelpers'
import {
  clearPlannerSession,
  getTripProfileContext,
  isSessionOwnedBy,
  loadPlannerSessionForUser,
  savePlannerSession,
} from '../utils/tripStorage'

const DASHBOARD_TABS = [
  { id: 'overview', label: 'Overview' },
  { id: 'daily', label: 'Daily Itinerary' },
  { id: 'budget', label: 'Budget' },
  { id: 'stays', label: 'Stays & Transport' },
  { id: 'food', label: 'Food & Travel Tips' },
  { id: 'map', label: 'Map' },
]

const SLOT_LABELS = [
  { key: 'morning', label: 'Morning' },
  { key: 'afternoon', label: 'Afternoon' },
  { key: 'evening', label: 'Evening' },
]

const CHART_COLORS = ['#79B8A1', '#A0A8AE', '#538272', '#E8E6E1', '#E3B36B']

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

function getQuoteFreshnessLabel(offer) {
  if (!offer) return ''
  const observedMs = offer.observedAt ? new Date(offer.observedAt).getTime() : NaN
  const ttlMs = Number(offer.ttlSeconds) > 0 ? Number(offer.ttlSeconds) * 1000 : 0
  if (Number.isFinite(observedMs) && ttlMs > 0 && Date.now() - observedMs > ttlMs) {
    return 'Selected · Quote Expired (Stale)'
  }
  return offer.isLive ? 'Selected · Live Quote' : 'Selected · Cached Quote'
}

export function GeneratedItineraryPage() {
  const navigate = useNavigate()
  const { user, loading: authLoading, isAuthenticated, isConfigured } = useAuth()
  const initialSession = loadPlannerSessionForUser(user?.id || '', {
    authLoading,
  })

  const [sessionState, setSessionState] = useState(initialSession)
  const [activeTab, setActiveTab] = useState('overview')
  const [selectedDayIndex, setSelectedDayIndex] = useState(0)
  const [isRegenerating, setIsRegenerating] = useState(false)
  const [regenError, setRegenError] = useState('')
  const [isSaving, setIsSaving] = useState(false)
  const [savedTripId, setSavedTripId] = useState(initialSession?.savedTripId || '')
  const [savedSignature, setSavedSignature] = useState(
    initialSession?.savedSignature || '',
  )
  const [saveError, setSaveError] = useState('')
  const [statusToast, setStatusToast] = useState('')

  const abortRef = useRef(null)
  const isRegeneratingRef = useRef(false)
  const isSavingRef = useRef(false)

  useEffect(() => {
    if (authLoading || !sessionState) return
    if (!isSessionOwnedBy(sessionState, user?.id || '')) {
      clearPlannerSession()
    }
  }, [authLoading, user?.id, sessionState])

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  const visibleSession =
    !authLoading && sessionState && !isSessionOwnedBy(sessionState, user?.id || '')
      ? null
      : sessionState

  const form = visibleSession?.form || null
  const prompt = visibleSession?.prompt || ''
  const activePresetId = visibleSession?.activePresetId || ''
  const result = visibleSession?.generatedResult || null
  const generatedSignature = visibleSession?.generatedSignature || ''

  const destinationMedia = useDestinationMedia(
    form?.destination || result?.request?.destination || '',
    activePresetId,
  )
  const destinationIntel = useDestinationIntelligence(
    form?.destination || result?.request?.destination || '',
  )

  const currentPayload = useMemo(() => {
    if (!form) return null
    return buildPlannerRequestPayload(prompt, form, getTripProfileContext(visibleSession))
  }, [prompt, form, visibleSession])

  const isStale = Boolean(
    result &&
      currentPayload &&
      generatedSignature &&
      JSON.stringify(currentPayload) !== generatedSignature,
  )

  const handleRegenerate = async () => {
    if (isRegeneratingRef.current || !currentPayload) return

    isRegeneratingRef.current = true
    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller

    setIsRegenerating(true)
    setRegenError('')
    setStatusToast('')

    try {
      const freshResult = await generateTripItinerary(currentPayload, {
        signal: controller.signal,
      })
      const nextSignature = JSON.stringify(currentPayload)
      const nextSession = {
        form,
        prompt,
        activePresetId,
        generatedResult: freshResult,
        generatedSignature: nextSignature,
        profileContext: getTripProfileContext(visibleSession),
        ownerUserId: user?.id || '',
        savedTripId: '',
        savedSignature: '',
      }
      savePlannerSession(nextSession)
      setSessionState(nextSession)
      setSavedTripId('')
      setSavedSignature('')
      setSaveError('')
      setSelectedDayIndex(0)
      setStatusToast(
        `Regenerated ${freshResult.itinerary.durationDays}-day itinerary for ${currentPayload.destination}.`,
      )
    } catch (err) {
      if (err?.name === 'AbortError') return
      // Preserve last successful itinerary on failure
      setRegenError(
        err?.message ||
          'Failed to regenerate itinerary. Your previous itinerary has been preserved.',
      )
    } finally {
      isRegeneratingRef.current = false
      setIsRegenerating(false)
    }
  }

  const effectiveSavedTripId = visibleSession ? savedTripId : ''
  const effectiveSavedSignature = visibleSession ? savedSignature : ''
  const currentTripSig = generatedSignature || JSON.stringify(currentPayload || {})
  const isCurrentTripSaved = Boolean(
    effectiveSavedTripId &&
      currentTripSig &&
      effectiveSavedSignature === currentTripSig &&
      !isStale,
  )

  const handleSaveTrip = async () => {
    if (isSavingRef.current || !result?.itinerary || !form || isCurrentTripSaved) {
      return
    }

    if (!isAuthenticated) {
      navigate('/auth', { state: { from: '/itinerary' } })
      return
    }

    if (!isConfigured) {
      setSaveError(
        'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to save trips.',
      )
      return
    }

    isSavingRef.current = true
    setIsSaving(true)
    setSaveError('')

    try {
      const { data, error } = await saveTrip({
        title: result.itinerary.tripTitle || form.destination,
        destination: form.destination || result.request?.destination,
        startDate: form.startDate,
        endDate: form.endDate,
        budget: Number(result.request?.budgetINR || form.budget || 0),
        tripInputs: {
          form,
          prompt,
          activePresetId,
          request: result.request || currentPayload,
          generatedSignature: currentTripSig,
          profileContext: getTripProfileContext(visibleSession),
        },
        itinerary: result.itinerary,
      })

      if (error) {
        setSaveError(error.message || 'Unable to save trip right now. Please try again.')
        return
      }

      const nextSavedId = data?.id || effectiveSavedTripId || 'saved'
      const updatedSession = {
        ...(visibleSession || {}),
        form,
        prompt,
        activePresetId,
        generatedResult: result,
        generatedSignature: currentTripSig,
        ownerUserId: user?.id || '',
        savedTripId: nextSavedId,
        savedTripUpdatedAt: data?.updated_at || data?.created_at || '',
        savedSignature: currentTripSig,
      }
      savePlannerSession(updatedSession)
      setSessionState(updatedSession)
      setSavedTripId(nextSavedId)
      setSavedSignature(currentTripSig)
      setStatusToast('Trip saved to your account.')
    } catch (err) {
      setSaveError(err?.message || 'Unable to save trip right now. Please try again.')
    } finally {
      isSavingRef.current = false
      setIsSaving(false)
    }
  }

  // Empty state when user visits /itinerary directly without a generated trip
  if (!result?.itinerary || !form) {
    return (
      <WorkspaceLayout>
        <div className="py-10 flex flex-col items-start gap-4 max-w-xl">
          <span className="font-mono text-label-sm text-dark-accent uppercase">
            Generated Itinerary
          </span>
          <h1 className="font-display text-display-md-mobile md:text-display-md text-dark-on-surface">
            No generated itinerary yet.
          </h1>
          <p className="font-body text-body-md text-dark-on-surface-variant text-pretty">
            Configure your destination, future travel dates, and INR budget in
            the AI Trip Planner to generate a personalized itinerary with Gemini.
          </p>
          <Link
            to="/planner"
            className="px-5 py-2.5 rounded-full bg-dark-accent text-dark-on-accent hover:bg-dark-on-surface transition-colors inline-flex items-center gap-2 font-label text-label-md"
          >
            <Sparkles className="w-4 h-4" aria-hidden="true" />
            Go to AI Trip Planner
          </Link>
        </div>
      </WorkspaceLayout>
    )
  }

  const { itinerary, meta } = result
  const requestMeta = result.request || currentPayload
  const targetBudget = Number(requestMeta?.budgetINR || form.budget || 0)
  const estimatedTotal = Number(itinerary.estimatedTotalINR || 0)
  const diffINR = estimatedTotal - targetBudget
  const diffPct =
    targetBudget > 0 ? Math.round((Math.abs(diffINR) / targetBudget) * 100) : 0
  const isWithinBudget = estimatedTotal <= targetBudget

  const days = itinerary.days || []
  const safeDayIdx = selectedDayIdxOrZero(selectedDayIndex, days.length)
  const activeDay = days[safeDayIdx]

  const durationDays = itinerary.durationDays || requestMeta?.durationDays || days.length
  const nights =
    typeof itinerary.nights === 'number'
      ? itinerary.nights
      : Math.max(0, durationDays - 1)
  const travellers = requestMeta?.travellers || form.travellers || 1
  const departureLabel = requestMeta?.departure || form.departure
  const destinationLabel = requestMeta?.destination || form.destination
  const dateRangeLabel = formatDateRangeLabel(
    requestMeta?.startDate || form.startDate,
    requestMeta?.endDate || form.endDate,
  )

  const chartData = (itinerary.budgetBreakdown || []).map((item) => ({
    name: item.category,
    estimatedINR: item.estimatedINR,
  }))

  return (
    <WorkspaceLayout>
      <div className="flex flex-col gap-5">
        {/* Top Action Bar */}
        <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b border-dark-outline-variant">
          <div className="flex flex-col gap-1 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-dark-accent" aria-hidden="true" />
              <span className="font-mono text-label-sm text-dark-accent uppercase">
                Gemini AI Itinerary · {meta?.model || 'gemini-2.5-flash'}
              </span>
            </div>
            <h1 className="font-headline text-headline-lg-mobile md:text-[32px] md:leading-[1.18] text-dark-on-surface text-balance">
              {itinerary.tripTitle}
            </h1>
            <p className="font-body text-body-sm text-dark-on-surface-variant">
              {departureLabel} → {destinationLabel} · {dateRangeLabel} ·{' '}
              {durationDays} {durationDays === 1 ? 'Day' : 'Days'} / {nights}{' '}
              {nights === 1 ? 'Night' : 'Nights'} · {travellers}{' '}
              {travellers === 1 ? 'Adult' : 'Adults'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => navigate('/planner')}
              className="px-4 py-2 rounded-full bg-dark-surface-card border border-dark-outline-variant hover:border-dark-accent text-dark-on-surface transition-colors inline-flex items-center gap-2"
            >
              <Pencil className="w-4 h-4 text-dark-accent" aria-hidden="true" />
              <span className="font-label text-label-md">Edit Trip</span>
            </button>

            <button
              type="button"
              disabled={isSaving || isCurrentTripSaved}
              onClick={handleSaveTrip}
              className={`px-4 py-2 rounded-full border transition-colors inline-flex items-center gap-2 disabled:opacity-75 ${
                isCurrentTripSaved
                  ? 'bg-dark-accent-container/40 border-dark-accent/50 text-dark-accent'
                  : 'bg-dark-surface-card border-dark-outline-variant hover:border-dark-accent text-dark-on-surface'
              }`}
            >
              {isSaving ? (
                <Loader2 className="w-4 h-4 animate-spin text-dark-accent" aria-hidden="true" />
              ) : isCurrentTripSaved ? (
                <Check className="w-4 h-4 text-dark-accent" aria-hidden="true" />
              ) : (
                <Bookmark className="w-4 h-4 text-dark-accent" aria-hidden="true" />
              )}
              <span className="font-label text-label-md">
                {isSaving ? 'Saving…' : isCurrentTripSaved ? 'Saved' : 'Save Trip'}
              </span>
            </button>

            <button
              type="button"
              disabled={isRegenerating}
              onClick={handleRegenerate}
              className="px-4 py-2 rounded-full bg-dark-accent text-dark-on-accent hover:bg-dark-on-surface disabled:opacity-60 transition-colors inline-flex items-center gap-2 shadow-sm"
            >
              {isRegenerating ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : (
                <RefreshCw className="w-4 h-4" aria-hidden="true" />
              )}
              <span className="font-label text-label-md">
                {isRegenerating ? 'Regenerating…' : 'Regenerate Trip'}
              </span>
            </button>

            <Link
              to="/planner"
              className="px-3.5 py-2 rounded-full bg-dark-surface border border-dark-outline-variant hover:border-dark-accent text-dark-on-surface-variant hover:text-dark-on-surface transition-colors inline-flex items-center gap-1.5"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span className="font-label text-label-md">Planner</span>
            </Link>
          </div>
        </header>

        {/* Status / Error / Stale Banners */}
        {statusToast && (
          <ToastBanner
            message={statusToast}
            onDismiss={() => setStatusToast('')}
            className="self-start max-w-full"
          />
        )}

        {saveError && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-dark-warning-container/80 border border-dark-warning/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 text-dark-warning">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <span className="font-body text-body-sm text-dark-on-surface">
                {saveError}
              </span>
            </div>
            <button
              type="button"
              disabled={isSaving}
              onClick={handleSaveTrip}
              className="self-start sm:self-auto px-3.5 py-1.5 rounded-full bg-dark-accent text-dark-on-accent font-label text-label-sm"
            >
              Retry Save
            </button>
          </div>
        )}

        {regenError && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-dark-warning-container/80 border border-dark-warning/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 text-dark-warning">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <span className="font-body text-body-sm text-dark-on-surface">
                {regenError}
              </span>
            </div>
            <button
              type="button"
              disabled={isRegenerating}
              onClick={handleRegenerate}
              className="self-start sm:self-auto px-3.5 py-1.5 rounded-full bg-dark-accent text-dark-on-accent font-label text-label-sm"
            >
              Retry
            </button>
          </div>
        )}

        {isStale && (
          <div
            role="status"
            className="p-3.5 rounded-lg bg-dark-warning-container/70 border border-dark-warning/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2.5 text-dark-warning">
              <AlertTriangle className="w-5 h-5 shrink-0" aria-hidden="true" />
              <span className="font-body text-body-sm text-dark-on-surface">
                Planner parameters changed since this itinerary was generated.
              </span>
            </div>
            <button
              type="button"
              disabled={isRegenerating}
              onClick={handleRegenerate}
              className="self-start sm:self-auto px-4 py-1.5 rounded-full bg-dark-accent text-dark-on-accent font-label text-label-sm"
            >
              Regenerate Now
            </button>
          </div>
        )}

        {/* Dashboard Tabs */}
        <nav
          aria-label="Itinerary sections"
          className="flex items-center gap-2 overflow-x-auto pb-1"
          role="tablist"
        >
          {DASHBOARD_TABS.map((tab) => {
            const active = activeTab === tab.id
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTab(tab.id)}
                className={`px-4 py-2 rounded-full whitespace-nowrap shrink-0 font-label text-label-md transition-colors ${
                  active
                    ? 'bg-dark-accent text-dark-on-accent'
                    : 'bg-dark-surface-card border border-dark-outline-variant text-dark-on-surface-variant hover:text-dark-on-surface'
                }`}
              >
                {tab.label}
              </button>
            )
          })}
        </nav>

        {/* TAB 1: OVERVIEW */}
        {activeTab === 'overview' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            {/* Hero Destination Photo + Overview Copy */}
            <div className="lg:col-span-7 flex flex-col gap-4">
              <div className="relative rounded-lg overflow-hidden border border-dark-outline-variant bg-dark-surface-card min-h-[240px] flex flex-col justify-between shadow-lg">
                {destinationMedia.image ? (
                  <>
                    <img
                      src={destinationMedia.image}
                      alt={destinationMedia.imageAlt || destinationLabel}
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
                    <Compass className="w-12 h-12 text-dark-accent opacity-30" />
                  </div>
                )}

                <div className="relative z-10 p-4 flex flex-wrap items-center justify-between gap-2">
                  <span className="font-mono text-label-sm px-3 py-1 rounded-full bg-dark-surface-card/90 border border-dark-outline-variant text-dark-on-surface">
                    {durationDays} {durationDays === 1 ? 'Day' : 'Days'} ·{' '}
                    {nights} {nights === 1 ? 'Night' : 'Nights'}
                  </span>
                  <span
                    className={`font-mono text-label-sm px-3 py-1 rounded-full border ${
                      isWithinBudget
                        ? 'bg-dark-accent-container border-dark-accent/40 text-dark-accent'
                        : 'bg-dark-warning-container border-dark-warning/40 text-dark-warning'
                    }`}
                  >
                    {isWithinBudget ? 'Est. Within Budget' : 'Est. Over Budget'}
                  </span>
                </div>

                <div className="relative z-10 p-5 flex flex-col gap-1.5">
                  <span className="font-label text-label-sm text-dark-accent">
                    {departureLabel} → {destinationLabel}
                  </span>
                  <h2 className="font-headline text-headline-md text-dark-on-surface">
                    {itinerary.tripTitle}
                  </h2>
                  {destinationMedia.image && destinationMedia.attribution && (
                    <div className="flex flex-wrap items-center gap-2 text-body-sm text-dark-on-surface-variant">
                      <span>
                        Photo: {destinationMedia.attribution.artist} (
                        {destinationMedia.attribution.license})
                      </span>
                      {destinationMedia.attribution.sourceUrl && (
                        <a
                          href={destinationMedia.attribution.sourceUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-dark-accent hover:text-dark-on-surface"
                        >
                          Source
                          <ExternalLink className="w-3 h-3" aria-hidden="true" />
                        </a>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 flex flex-col gap-3">
                <h3 className="font-headline text-title-lg text-dark-on-surface">
                  Trip Overview
                </h3>
                <p className="font-body text-body-md text-dark-on-surface-variant text-pretty">
                  {itinerary.overview}
                </p>

                {itinerary.highlights?.length > 0 && (
                  <div className="pt-2 border-t border-dark-outline-variant flex flex-col gap-2">
                    <span className="font-label text-label-md text-dark-accent">
                      Trip Highlights
                    </span>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                      {itinerary.highlights.map((hl) => (
                        <li
                          key={hl}
                          className="flex items-start gap-2 font-body text-body-sm text-dark-on-surface"
                        >
                          <CheckCircle2
                            className="w-4 h-4 text-dark-accent shrink-0 mt-0.5"
                            aria-hidden="true"
                          />
                          <span>{hl}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            </div>

            {/* Key Metrics & Estimate Disclaimer */}
            <div className="lg:col-span-5 flex flex-col gap-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="p-4 rounded-lg bg-dark-surface-card border border-dark-outline-variant flex flex-col gap-1">
                  <span className="font-body text-body-sm text-dark-on-surface-variant">
                    Requested Budget
                  </span>
                  <span className="font-mono text-headline-md text-dark-on-surface tabular-nums">
                    {formatINR(targetBudget)}
                  </span>
                </div>

                <div className="p-4 rounded-lg bg-dark-surface-card border border-dark-outline-variant flex flex-col gap-1">
                  <span className="font-body text-body-sm text-dark-on-surface-variant">
                    Estimated Total
                  </span>
                  <span
                    className={`font-mono text-headline-md tabular-nums ${
                      isWithinBudget ? 'text-dark-accent' : 'text-dark-warning'
                    }`}
                  >
                    {formatINR(estimatedTotal)}
                  </span>
                </div>

                <div className="p-4 rounded-lg bg-dark-surface-card border border-dark-outline-variant flex flex-col gap-1">
                  <span className="font-body text-body-sm text-dark-on-surface-variant">
                    Budget Variance
                  </span>
                  <span
                    className={`font-mono text-title-lg tabular-nums ${
                      isWithinBudget ? 'text-dark-accent' : 'text-dark-warning'
                    }`}
                  >
                    {diffINR === 0
                      ? 'Exactly on budget'
                      : diffINR < 0
                        ? `${formatINR(Math.abs(diffINR))} under (${diffPct}%)`
                        : `${formatINR(diffINR)} over (${diffPct}%)`}
                  </span>
                </div>

                <div className="p-4 rounded-lg bg-dark-surface-card border border-dark-outline-variant flex flex-col gap-1">
                  <span className="font-body text-body-sm text-dark-on-surface-variant">
                    Duration &amp; Group
                  </span>
                  <span className="font-mono text-title-lg text-dark-on-surface tabular-nums">
                    {durationDays}d / {nights}n · {travellers}{' '}
                    {travellers === 1 ? 'Adult' : 'Adults'}
                  </span>
                </div>
              </div>

              {itinerary.budgetConflictNote && (
                <div className="p-4 rounded-lg bg-dark-warning-container/70 border border-dark-warning/40 flex items-start gap-2.5">
                  <AlertTriangle
                    className="w-4 h-4 text-dark-warning shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label text-label-md text-dark-warning">
                      Budget Advisory
                    </span>
                    <p className="font-body text-body-sm text-dark-on-surface">
                      {itinerary.budgetConflictNote}
                    </p>
                  </div>
                </div>
              )}

              <WeatherSummaryCard
                intel={destinationIntel}
                startDate={requestMeta?.startDate || form.startDate}
                endDate={requestMeta?.endDate || form.endDate}
                mode="overview"
              />

              <WeatherAdvisoryCard
                intel={destinationIntel}
                startDate={requestMeta?.startDate || form.startDate}
                endDate={requestMeta?.endDate || form.endDate}
              />

              <div className="p-4 rounded-lg bg-dark-surface-card border border-dark-outline-variant flex items-start gap-2.5">
                <Info
                  className="w-4 h-4 text-dark-accent shrink-0 mt-0.5"
                  aria-hidden="true"
                />
                <p className="font-body text-body-sm text-dark-on-surface-variant">
                  {itinerary.disclaimer}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* TAB 2: DAILY ITINERARY (Selected Day Only) */}
        {activeTab === 'daily' && (
          <section
            aria-label="Daily itinerary"
            className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 sm:p-6 shadow-lg flex flex-col gap-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-dark-outline-variant">
              <div
                className="flex flex-wrap items-center gap-2"
                role="tablist"
                aria-label="Day selector"
              >
                {days.map((day, idx) => {
                  const active = idx === safeDayIdx
                  return (
                    <button
                      key={day.dayNumber}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => setSelectedDayIndex(idx)}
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

              {activeDay && (
                <span className="font-mono text-label-sm text-dark-accent tabular-nums">
                  Est. Activity &amp; Local Spend:{' '}
                  {formatINR(activeDay.estimatedDailyExpenseINR)}
                </span>
              )}
            </div>

            {activeDay && (
              <div className="flex flex-col gap-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <h2 className="font-headline text-headline-md text-dark-on-surface">
                    Day {activeDay.dayNumber}: {activeDay.theme}
                  </h2>
                  <span className="font-mono text-body-sm text-dark-on-surface-variant">
                    {activeDay.date}
                    {activeDay.dayNumber === 1
                      ? ' · Arrival Day'
                      : activeDay.dayNumber === durationDays
                        ? ' · Return Day'
                        : ''}
                  </span>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {SLOT_LABELS.map(({ key, label }) => {
                    const slot = activeDay[key]
                    if (!slot) return null
                    return (
                      <article
                        key={key}
                        className="p-4 rounded-md bg-dark-surface border border-dark-outline-variant flex flex-col justify-between gap-3"
                      >
                        <div className="flex flex-col gap-2">
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-mono text-label-sm px-2.5 py-0.5 rounded-full bg-dark-surface-secondary text-dark-accent inline-flex items-center gap-1">
                              <Clock className="w-3 h-3" aria-hidden="true" />
                              {label}
                            </span>
                            <span className="font-mono text-label-sm text-dark-on-surface tabular-nums">
                              Est. {formatINR(slot.estimatedCostINR)}
                            </span>
                          </div>

                          <span className="font-mono text-body-sm text-dark-on-surface-variant">
                            {formatActivityTimeWindow(slot.timeWindow, label)}
                          </span>

                          <h3 className="font-label text-label-lg text-dark-on-surface">
                            {slot.activity}
                          </h3>

                          <div className="inline-flex items-center gap-1.5 text-dark-accent font-label text-label-sm">
                            <MapPin
                              className="w-3.5 h-3.5 shrink-0"
                              aria-hidden="true"
                            />
                            <span>{slot.attraction}</span>
                          </div>
                        </div>

                        <p className="font-body text-body-sm text-dark-on-surface-variant pt-2 border-t border-dark-outline-variant">
                          {slot.notes}
                        </p>
                      </article>
                    )
                  })}
                </div>
              </div>
            )}
          </section>
        )}

        {/* TAB 3: BUDGET */}
        {activeTab === 'budget' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <div className="lg:col-span-7 rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-dark-outline-variant">
                <div className="flex items-center gap-2">
                  <Wallet className="w-4 h-4 text-dark-accent" aria-hidden="true" />
                  <h2 className="font-headline text-title-lg text-dark-on-surface">
                    Category Breakdown (AI Estimates)
                  </h2>
                </div>
                <span
                  className={`font-mono text-label-sm px-3 py-1 rounded-full border tabular-nums ${
                    isWithinBudget
                      ? 'bg-dark-accent-container border-dark-accent/40 text-dark-accent'
                      : 'bg-dark-warning-container border-dark-warning/40 text-dark-warning'
                  }`}
                >
                  {diffINR === 0
                    ? 'Exactly on budget'
                    : diffINR < 0
                      ? `${formatINR(Math.abs(diffINR))} Remaining (${diffPct}%)`
                      : `${formatINR(diffINR)} Over Target (${diffPct}%)`}
                </span>
              </div>

              {chartData.length > 0 && (
                <div className="w-full h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart
                      data={chartData}
                      margin={{ top: 8, right: 12, left: 0, bottom: 8 }}
                    >
                      <XAxis
                        dataKey="name"
                        stroke="#A0A8AE"
                        fontSize={12}
                        tickLine={false}
                      />
                      <YAxis
                        stroke="#A0A8AE"
                        fontSize={12}
                        tickLine={false}
                        tickFormatter={(val) => `₹${Math.round(val / 1000)}k`}
                      />
                      <Tooltip
                        formatter={(value) => [formatINR(value), 'Est. Spend']}
                        contentStyle={{
                          backgroundColor: '#181C20',
                          borderColor: '#353D43',
                          borderRadius: '8px',
                          color: '#E8E6E1',
                        }}
                      />
                      <Bar dataKey="estimatedINR" radius={[6, 6, 0, 0]}>
                        {chartData.map((entry, idx) => (
                          <Cell
                            key={entry.name}
                            fill={CHART_COLORS[idx % CHART_COLORS.length]}
                          />
                        ))}
                      </Bar>
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}

              <div className="flex flex-col gap-2.5">
                {itinerary.budgetBreakdown.map((item) => (
                  <div
                    key={item.category}
                    className="p-3 rounded-md bg-dark-surface border border-dark-outline-variant flex items-start justify-between gap-3"
                  >
                    <div className="flex flex-col gap-0.5">
                      <span className="font-label text-label-md text-dark-on-surface">
                        {item.category}
                      </span>
                      <span className="font-body text-body-sm text-dark-on-surface-variant">
                        {item.notes}
                      </span>
                    </div>
                    <span className="font-mono text-label-md text-dark-accent tabular-nums shrink-0">
                      Est. {formatINR(item.estimatedINR)}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col gap-4">
              <div className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 flex flex-col gap-3">
                <h3 className="font-headline text-title-lg text-dark-on-surface">
                  Requested vs Estimated Total
                </h3>
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 rounded-md bg-dark-surface border border-dark-outline-variant">
                    <span className="font-body text-body-sm text-dark-on-surface-variant block">
                      Target ({travellers}{' '}
                      {travellers === 1 ? 'Adult' : 'Adults'})
                    </span>
                    <span className="font-mono text-headline-md text-dark-on-surface tabular-nums">
                      {formatINR(targetBudget)}
                    </span>
                  </div>
                  <div className="p-3 rounded-md bg-dark-surface border border-dark-outline-variant">
                    <span className="font-body text-body-sm text-dark-on-surface-variant block">
                      Est. Total
                    </span>
                    <span
                      className={`font-mono text-headline-md tabular-nums ${
                        isWithinBudget ? 'text-dark-accent' : 'text-dark-warning'
                      }`}
                    >
                      {formatINR(estimatedTotal)}
                    </span>
                  </div>
                </div>
                <span className="font-body text-body-sm text-dark-on-surface-variant tabular-nums">
                  Per-person estimate: ~
                  {formatINR(Math.round(estimatedTotal / Math.max(1, travellers)))} ·
                  Per-day estimate: ~
                  {formatINR(Math.round(estimatedTotal / Math.max(1, durationDays)))}
                </span>
              </div>

              <div className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 flex flex-col gap-3">
                <h3 className="font-headline text-title-lg text-dark-on-surface">
                  Affordable Alternatives &amp; Savings
                </h3>
                {itinerary.affordableAlternatives?.length > 0 ? (
                  itinerary.affordableAlternatives.map((alt, idx) => (
                    <div
                      key={`${alt.category}-${idx}`}
                      className="p-3 rounded-md bg-dark-surface border border-dark-outline-variant flex flex-col gap-1"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-label-sm text-dark-accent">
                          {alt.category}
                        </span>
                        <span className="font-mono text-label-sm text-dark-on-surface tabular-nums">
                          Est. save {formatINR(alt.estimatedSavingsINR)}
                        </span>
                      </div>
                      <p className="font-body text-body-sm text-dark-on-surface-variant">
                        {alt.suggestion}
                      </p>
                    </div>
                  ))
                ) : (
                  <p className="font-body text-body-sm text-dark-on-surface-variant">
                    Current selections fit within your target budget envelope.
                  </p>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: STAYS & TRANSPORT */}
        {activeTab === 'stays' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            <section className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 flex flex-col gap-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-dark-outline-variant">
                <div className="flex items-center gap-2">
                  <BedDouble
                    className="w-4 h-4 text-dark-accent"
                    aria-hidden="true"
                  />
                  <h2 className="font-headline text-title-lg text-dark-on-surface">
                    Accommodation Suggestions ({nights}{' '}
                    {nights === 1 ? 'Night' : 'Nights'})
                  </h2>
                </div>
              </div>

              {sessionState?.form?.selectedStayOption?.isLiveOffer && (
                <div className="p-4 rounded-md bg-dark-accent-container border border-dark-accent flex flex-col gap-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-label text-label-lg text-dark-on-surface">
                      {sessionState.form.selectedStayOption.name}
                    </span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-label-sm px-2 py-0.5 rounded-full border bg-dark-surface border-dark-accent/40 text-dark-accent">
                        {getQuoteFreshnessLabel(sessionState.form.selectedStayOption)}
                      </span>
                    </div>
                  </div>
                  {sessionState.form.selectedStayOption.imageUrl && (
                    <img
                      src={sessionState.form.selectedStayOption.imageUrl}
                      alt={sessionState.form.selectedStayOption.name}
                      className="h-32 w-full object-cover rounded-sm"
                      loading="lazy"
                    />
                  )}
                  <div className="flex flex-wrap items-center gap-3 font-mono text-label-sm text-dark-accent tabular-nums">
                    <span>
                      {sessionState.form.selectedStayOption.totalPriceINR != null
                        ? `Quoted total: ${formatINR(sessionState.form.selectedStayOption.totalPriceINR)}`
                        : 'Check price on provider'}
                    </span>
                    {sessionState.form.selectedStayOption.pricePerNightINR != null && (
                      <>
                        <span className="text-dark-on-surface-variant">·</span>
                        <span>
                          {formatINR(sessionState.form.selectedStayOption.pricePerNightINR)} / night
                        </span>
                      </>
                    )}
                  </div>
                  <p className="font-body text-body-sm text-dark-on-surface-variant">
                    {[
                      sessionState.form.selectedStayOption.address,
                      sessionState.form.selectedStayOption.stars != null
                        ? `${sessionState.form.selectedStayOption.stars}★`
                        : '',
                      sessionState.form.selectedStayOption.rating != null
                        ? `Rating ${sessionState.form.selectedStayOption.rating}`
                        : '',
                      sessionState.form.selectedStayOption.freeCancellation
                        ? 'Free cancellation'
                        : '',
                    ]
                      .filter(Boolean)
                      .join(' · ')}
                  </p>
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {sessionState.form.selectedStayOption.observedAt && (
                      <span className="font-mono text-label-sm text-dark-on-surface-variant">
                        Observed: {new Date(sessionState.form.selectedStayOption.observedAt).toLocaleString('en-IN')}
                      </span>
                    )}
                    {sessionState.form.selectedStayOption.bookingUrl && (
                      <a
                        href={sessionState.form.selectedStayOption.bookingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-sm bg-dark-accent text-dark-on-accent font-label text-label-sm inline-flex items-center gap-1 hover:opacity-90"
                      >
                        Book Hotel
                      </a>
                    )}
                  </div>
                </div>
              )}

              {itinerary.accommodationSuggestions
                .filter((stay) => {
                  const selectedName = sessionState?.form?.selectedStayOption?.isLiveOffer
                    ? String(sessionState.form.selectedStayOption.name || '').trim().toLowerCase()
                    : ''
                  return !selectedName || String(stay.name || '').trim().toLowerCase() !== selectedName
                })
                .map((stay) => (
                <div
                  key={stay.name}
                  className="p-4 rounded-md bg-dark-surface border border-dark-outline-variant flex flex-col gap-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-label text-label-lg text-dark-on-surface">
                      {stay.name}
                    </span>
                    <span
                      className={`font-mono text-label-sm px-2.5 py-0.5 rounded-full border ${
                        stay.isPreferred
                          ? 'bg-dark-accent-container border-dark-accent/40 text-dark-accent'
                          : 'bg-dark-surface-secondary border-dark-outline-variant text-dark-on-surface-variant'
                      }`}
                    >
                      {stay.isPreferred ? 'Preferred Style' : 'Budget Alternative'}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-3 font-mono text-label-sm text-dark-accent tabular-nums">
                    <span>~{formatINR(stay.estimatedPerNightINR)} / night</span>
                    <span className="text-dark-on-surface-variant">·</span>
                    <span>
                      Est. {nights}n total:{' '}
                      {formatINR(
                        stay.estimatedStayTotalINR ??
                          stay.estimatedPerNightINR * nights,
                      )}
                    </span>
                  </div>

                  <p className="font-body text-body-sm text-dark-on-surface-variant">
                    {stay.style} · {stay.area} — {stay.reason}
                  </p>
                </div>
              ))}
            </section>

            <section className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 flex flex-col gap-3">
              <div className="flex items-center gap-2 pb-2 border-b border-dark-outline-variant">
                <Car className="w-4 h-4 text-dark-accent" aria-hidden="true" />
                <h2 className="font-headline text-title-lg text-dark-on-surface">
                  Transportation Options (Est.)
                </h2>
              </div>

              {sessionState?.form?.selectedTransportOption?.isLiveOffer && (
                <div className="p-4 rounded-md bg-dark-accent-container border border-dark-accent flex flex-col gap-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-label text-label-lg text-dark-on-surface">
                      {sessionState.form.selectedTransportOption.airlines?.length
                        ? sessionState.form.selectedTransportOption.airlines.join(', ')
                        : sessionState.form.selectedTransportOption.transportLabel}
                    </span>
                    <span className="font-mono text-label-sm px-2 py-0.5 rounded-full border bg-dark-surface border-dark-accent/40 text-dark-accent">
                      {getQuoteFreshnessLabel(sessionState.form.selectedTransportOption)}
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 font-mono text-label-sm text-dark-accent tabular-nums">
                    <span>
                      {sessionState.form.selectedTransportOption.totalPriceINR != null
                        ? `Quoted total: ${formatINR(sessionState.form.selectedTransportOption.totalPriceINR)}`
                        : 'Fare unavailable'}
                    </span>
                    <span className="text-dark-on-surface-variant">·</span>
                    <span>
                      {sessionState.form.selectedTransportOption.stops === 0
                        ? 'Non-stop'
                        : `${sessionState.form.selectedTransportOption.stops ?? 0} stop(s)`}
                    </span>
                    {sessionState.form.selectedTransportOption.carryOnIncluded && (
                      <>
                        <span className="text-dark-on-surface-variant">·</span>
                        <span>Carry-on included</span>
                      </>
                    )}
                  </div>
                  {Array.isArray(sessionState.form.selectedTransportOption.legs) &&
                    sessionState.form.selectedTransportOption.legs.length > 0 && (
                      <div className="space-y-1 font-body text-body-sm text-dark-on-surface-variant">
                        {sessionState.form.selectedTransportOption.legs.map((leg, i) => (
                          <p key={`${leg.from}-${leg.to}-${i}`}>
                            {i === 0 ? 'Outbound: ' : 'Return: '}
                            {leg.from} → {leg.to}
                            {leg.departure && leg.arrival
                              ? ` (${formatFlightTimestamp(leg.departure)} – ${formatFlightTimestamp(leg.arrival)})`
                              : ''}
                          </p>
                        ))}
                      </div>
                    )}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    {sessionState.form.selectedTransportOption.observedAt && (
                      <span className="font-mono text-label-sm text-dark-on-surface-variant">
                        Observed: {new Date(sessionState.form.selectedTransportOption.observedAt).toLocaleString('en-IN')}
                      </span>
                    )}
                    {sessionState.form.selectedTransportOption.bookingUrl && (
                      <a
                        href={sessionState.form.selectedTransportOption.bookingUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="px-3 py-1.5 rounded-sm bg-dark-accent text-dark-on-accent font-label text-label-sm inline-flex items-center gap-1 hover:opacity-90"
                      >
                        Book Flight
                      </a>
                    )}
                  </div>
                </div>
              )}

              {itinerary.transportationSuggestions
                .filter((transit) => {
                  if (!sessionState?.form?.selectedTransportOption?.isLiveOffer) {
                    return true
                  }
                  return !String(transit.mode || '').toLowerCase().includes('flight')
                })
                .map((transit, idx) => (
                <div
                  key={`${transit.mode}-${idx}`}
                  className="p-4 rounded-md bg-dark-surface border border-dark-outline-variant flex flex-col gap-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-label text-label-lg text-dark-on-surface">
                      {transit.mode}
                    </span>
                    <div className="flex items-center gap-2">
                      <span
                        className={`font-mono text-label-sm px-2.5 py-0.5 rounded-full border ${
                          transit.isPreferred
                            ? 'bg-dark-accent-container border-dark-accent/40 text-dark-accent'
                            : 'bg-dark-surface-secondary border-dark-outline-variant text-dark-on-surface-variant'
                        }`}
                      >
                        {transit.isPreferred ? 'Preferred' : 'Cheaper Alternative'}
                      </span>
                      <span className="font-mono text-label-sm text-dark-on-surface tabular-nums">
                        Est. {formatINR(transit.estimatedCostINR)}
                      </span>
                    </div>
                  </div>
                  <p className="font-body text-body-sm text-dark-on-surface-variant">
                    {transit.routeOrTip}
                  </p>
                </div>
              ))}
            </section>
          </div>
        )}

        {/* TAB 5: FOOD & TRAVEL TIPS */}
        {activeTab === 'food' && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 items-start">
            <section className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 flex flex-col gap-3">
              <div className="flex items-center gap-2 pb-2 border-b border-dark-outline-variant">
                <Utensils className="w-4 h-4 text-dark-accent" aria-hidden="true" />
                <h2 className="font-headline text-title-lg text-dark-on-surface">
                  Local Food Recommendations (Est.)
                </h2>
              </div>

              {itinerary.localFoodRecommendations.map((food) => (
                <div
                  key={food.dishOrSpot}
                  className="p-3.5 rounded-md bg-dark-surface border border-dark-outline-variant flex items-start justify-between gap-3"
                >
                  <div className="flex flex-col gap-0.5">
                    <span className="font-label text-label-md text-dark-on-surface">
                      {food.dishOrSpot}
                    </span>
                    <span className="font-body text-body-sm text-dark-on-surface-variant">
                      {food.mealType} · {food.notes}
                    </span>
                  </div>
                  <span className="font-mono text-label-sm text-dark-accent tabular-nums shrink-0">
                    Est. {formatINR(food.estimatedCostINR)}
                  </span>
                </div>
              ))}
            </section>

            <section className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 flex flex-col gap-4">
              <div className="flex items-center gap-2 pb-2 border-b border-dark-outline-variant">
                <Lightbulb className="w-4 h-4 text-dark-accent" aria-hidden="true" />
                <h2 className="font-headline text-title-lg text-dark-on-surface">
                  Practical Tips, Culture &amp; Safety
                </h2>
              </div>

              {itinerary.practicalTips.length > 0 && (
                <ul className="flex flex-col gap-2">
                  {itinerary.practicalTips.map((tip) => (
                    <li
                      key={tip}
                      className="flex items-start gap-2 font-body text-body-sm text-dark-on-surface-variant"
                    >
                      <Lightbulb
                        className="w-4 h-4 text-dark-accent shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              )}

              {itinerary.culturalAndSafetyNotes?.length > 0 && (
                <div className="pt-3 border-t border-dark-outline-variant flex flex-col gap-2">
                  <span className="font-label text-label-md text-dark-accent inline-flex items-center gap-1.5">
                    <ShieldAlert className="w-4 h-4" aria-hidden="true" />
                    Cultural &amp; Safety Notes
                  </span>
                  <ul className="flex flex-col gap-2">
                    {itinerary.culturalAndSafetyNotes.map((note) => (
                      <li
                        key={note}
                        className="font-body text-body-sm text-dark-on-surface-variant"
                      >
                        • {note}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </section>
          </div>
        )}

        {/* TAB 6: INTERACTIVE LEAFLET MAP */}
        {activeTab === 'map' && (
          <ItineraryMapTab
            days={days}
            destinationLabel={destinationLabel}
            intel={destinationIntel}
          />
        )}
      </div>
    </WorkspaceLayout>
  )
}

function selectedDayIdxOrZero(idx, length) {
  return idx >= 0 && idx < length ? idx : 0
}
