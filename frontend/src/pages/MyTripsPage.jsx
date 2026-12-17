import { useCallback, useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  Calendar,
  Compass,
  Eye,
  Loader2,
  MapPin,
  RefreshCw,
  Sparkles,
  Trash2,
  Wallet,
} from 'lucide-react'
import { WorkspaceLayout } from '../components/layout/WorkspaceLayout'
import { ToastBanner } from '../components/ui/ToastBanner'
import { useAuth } from '../hooks/useAuth'
import { useDestinationMedia } from '../hooks/useDestinationMedia'
import { deleteUserTrip, fetchUserTrips } from '../services/tripStorageService'
import {
  buildPlannerRequestPayload,
  formatDateRangeLabel,
  formatINR,
} from '../utils/plannerHelpers'
import { savePlannerSession, getTripProfileContext } from '../utils/tripStorage'

function SavedTripCard({
  trip,
  isDeleting,
  confirmingDelete,
  onViewTrip,
  onRequestDelete,
  onConfirmDelete,
  onCancelDelete,
}) {
  const activePresetId = trip.trip_inputs?.activePresetId || ''
  const media = useDestinationMedia(trip.destination, activePresetId)
  const dateLabel = formatDateRangeLabel(trip.start_date, trip.end_date)

  return (
    <article className="rounded-lg bg-dark-surface-card border border-dark-outline-variant overflow-hidden flex flex-col justify-between transition-colors hover:border-dark-accent/50">
      <div>
        <div className="relative h-44 bg-dark-surface-secondary overflow-hidden">
          {media.image ? (
            <img
              src={media.image}
              alt={media.imageAlt || trip.destination}
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover"
            />
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center gap-2 text-dark-on-surface-variant">
              <Compass className="w-7 h-7 text-dark-accent/70" aria-hidden="true" />
              <span className="font-mono text-label-sm uppercase">
                {media.status === 'loading' ? 'Loading photo…' : trip.destination}
              </span>
            </div>
          )}
          <div className="absolute inset-0 bg-gradient-to-t from-dark-surface-card via-dark-surface-card/20 to-transparent" />
          <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between gap-2 text-dark-on-surface">
            <div className="flex items-center gap-1.5 min-w-0">
              <MapPin className="w-3.5 h-3.5 text-dark-accent shrink-0" aria-hidden="true" />
              <span className="font-label text-label-sm truncate">
                {trip.destination}
              </span>
            </div>
            {media.image && media.attribution?.artist && (
              <span className="font-body text-[11px] text-dark-on-surface-variant/90 truncate max-w-[45%]">
                Photo: {media.attribution.artist}
              </span>
            )}
          </div>
        </div>

        <div className="p-4 space-y-3">
          <h2 className="font-display text-title-md text-dark-on-surface line-clamp-2">
            {trip.title}
          </h2>

          <div className="space-y-1.5 text-dark-on-surface-variant">
            <div className="flex items-center gap-2">
              <Calendar className="w-4 h-4 text-dark-accent shrink-0" aria-hidden="true" />
              <span className="font-body text-body-sm">
                {dateLabel || `${trip.start_date} – ${trip.end_date}`}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <Wallet className="w-4 h-4 text-dark-accent shrink-0" aria-hidden="true" />
              <span className="font-mono text-label-md text-dark-on-surface">
                {formatINR(trip.budget)}
              </span>
              <span className="font-body text-body-sm text-dark-on-surface-variant">
                target budget
              </span>
            </div>
          </div>
        </div>
      </div>

      <div className="p-4 pt-0 flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          onClick={() => onViewTrip(trip)}
          disabled={isDeleting}
          className="flex-1 min-w-[120px] px-4 py-2 rounded-full bg-dark-accent text-dark-on-accent hover:bg-dark-on-surface disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-2 font-label text-label-md"
        >
          <Eye className="w-4 h-4" aria-hidden="true" />
          View Trip
        </button>

        {confirmingDelete ? (
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={isDeleting}
              onClick={() => onConfirmDelete(trip.id)}
              className="px-3 py-2 rounded-full bg-dark-warning-container border border-dark-warning/50 text-dark-warning hover:bg-dark-warning hover:text-dark-on-accent disabled:opacity-60 transition-colors inline-flex items-center gap-1.5 font-label text-label-sm"
            >
              {isDeleting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
              ) : (
                <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
              )}
              {isDeleting ? 'Deleting…' : 'Confirm'}
            </button>
            <button
              type="button"
              disabled={isDeleting}
              onClick={onCancelDelete}
              className="px-3 py-2 rounded-full bg-dark-surface border border-dark-outline-variant text-dark-on-surface-variant hover:text-dark-on-surface transition-colors font-label text-label-sm"
            >
              Cancel
            </button>
          </div>
        ) : (
          <button
            type="button"
            disabled={isDeleting}
            onClick={() => onRequestDelete(trip.id)}
            aria-label={`Delete ${trip.title}`}
            className="px-3.5 py-2 rounded-full bg-dark-surface border border-dark-outline-variant hover:border-dark-warning/60 text-dark-on-surface-variant hover:text-dark-warning transition-colors inline-flex items-center gap-1.5 font-label text-label-sm"
          >
            <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
            Delete Trip
          </button>
        )}
      </div>
    </article>
  )
}

export function MyTripsPage() {
  const navigate = useNavigate()
  const { user } = useAuth()
  const [trips, setTrips] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [confirmDeleteId, setConfirmDeleteId] = useState('')
  const [deletingId, setDeletingId] = useState('')
  const [toast, setToast] = useState('')

  const loadTrips = useCallback(async () => {
    setLoading(true)
    setError('')
    const { data, error: fetchError } = await fetchUserTrips()
    if (fetchError) {
      setError(fetchError.message || 'Unable to load saved trips.')
      setTrips([])
    } else {
      setTrips(data || [])
    }
    setLoading(false)
  }, [])

  useEffect(() => {
    let cancelled = false
    fetchUserTrips().then(({ data, error: fetchError }) => {
      if (cancelled) return
      if (fetchError) {
        setError(fetchError.message || 'Unable to load saved trips.')
        setTrips([])
      } else {
        setTrips(data || [])
      }
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [])

  const handleViewTrip = (trip) => {
    const inputs = trip.trip_inputs || {}
    const restoredForm = inputs.form || {
      departure: inputs.request?.departure || 'Origin',
      destination: trip.destination,
      startDate: trip.start_date,
      endDate: trip.end_date,
      travellers: inputs.request?.travellers || 2,
      budget: Number(trip.budget || 0),
      interests: inputs.request?.interests || [],
      accommodation: inputs.request?.accommodation || 'AI Recommended',
      transport: inputs.request?.transport || 'AI Recommended',
    }
    const restoredPrompt =
      inputs.prompt ||
      inputs.request?.prompt ||
      `Saved trip to ${trip.destination}`
    const profileContext = getTripProfileContext({
      profileContext: inputs.profileContext,
      generatedSignature: inputs.generatedSignature,
      generatedResult: { request: inputs.request },
    })
    const restoredRequest =
      inputs.request || buildPlannerRequestPayload(restoredPrompt, restoredForm, profileContext)
    const restoredSignature =
      inputs.generatedSignature ||
      JSON.stringify(buildPlannerRequestPayload(restoredPrompt, restoredForm, profileContext))

    savePlannerSession({
      form: restoredForm,
      prompt: restoredPrompt,
      activePresetId: inputs.activePresetId || '',
      generatedResult: {
        itinerary: trip.itinerary,
        request: restoredRequest,
        meta: {
          provider: 'supabase',
          savedAt: trip.created_at,
          isEstimateOnly: true,
        },
      },
      generatedSignature: restoredSignature,
      profileContext,
      ownerUserId: trip.user_id || user?.id || '',
      savedTripId: trip.id,
      savedTripUpdatedAt: trip.updated_at || trip.created_at || '',
      savedSignature: restoredSignature,
    })

    navigate('/itinerary', { state: { fromMyTrips: true } })
  }

  const handleConfirmDelete = async (tripId) => {
    if (!tripId || deletingId) return
    setDeletingId(tripId)
    setError('')

    const { error: deleteError } = await deleteUserTrip(tripId)
    if (deleteError) {
      setError(deleteError.message || 'Unable to delete trip right now.')
    } else {
      setTrips((prev) => prev.filter((item) => item.id !== tripId))
      setConfirmDeleteId('')
      setToast('Trip deleted from your saved trips.')
    }
    setDeletingId('')
  }

  return (
    <WorkspaceLayout>
      <div className="space-y-6 pb-8">
        {toast && (
          <ToastBanner message={toast} onClose={() => setToast('')} />
        )}

        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-dark-outline-variant pb-4">
          <div className="space-y-1">
            <span className="font-mono text-label-sm text-dark-accent uppercase">
              Saved Cloud Trips
            </span>
            <h1 className="font-display text-display-sm text-dark-on-surface">
              My Trips
            </h1>
            <p className="font-body text-body-md text-dark-on-surface-variant">
              Reopen saved itineraries instantly or manage your planned trips.
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={loadTrips}
              disabled={loading}
              className="px-3.5 py-2 rounded-full bg-dark-surface-card border border-dark-outline-variant hover:border-dark-accent text-dark-on-surface transition-colors inline-flex items-center gap-2 font-label text-label-sm"
            >
              <RefreshCw
                className={`w-4 h-4 text-dark-accent ${loading ? 'animate-spin' : ''}`}
                aria-hidden="true"
              />
              Refresh
            </button>
            <Link
              to="/planner"
              className="px-4 py-2 rounded-full bg-dark-accent text-dark-on-accent hover:bg-dark-on-surface transition-colors inline-flex items-center gap-2 font-label text-label-md"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              Plan New Trip
            </Link>
          </div>
        </header>

        {error && (
          <div
            role="alert"
            className="p-4 rounded-lg bg-dark-warning-container/80 border border-dark-warning/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 text-dark-warning">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <span className="font-body text-body-sm text-dark-on-surface">
                {error}
              </span>
            </div>
            <button
              type="button"
              onClick={loadTrips}
              className="self-start sm:self-auto px-3.5 py-1.5 rounded-full bg-dark-accent text-dark-on-accent font-label text-label-sm"
            >
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {[1, 2, 3].map((n) => (
              <div
                key={n}
                className="h-80 rounded-lg bg-dark-surface-card border border-dark-outline-variant animate-pulse"
              />
            ))}
          </div>
        ) : trips.length === 0 ? (
          <div className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-8 text-center max-w-xl mx-auto space-y-4">
            <div className="w-12 h-12 rounded-full bg-dark-accent-container/40 border border-dark-accent/30 flex items-center justify-center mx-auto text-dark-accent">
              <MapPin className="w-6 h-6" aria-hidden="true" />
            </div>
            <div className="space-y-1.5">
              <h2 className="font-display text-title-lg text-dark-on-surface">
                No saved trips yet
              </h2>
              <p className="font-body text-body-md text-dark-on-surface-variant">
                Generate an itinerary in the AI Trip Planner and click Save Trip
                to keep it here for quick access.
              </p>
            </div>
            <Link
              to="/planner"
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-dark-accent text-dark-on-accent hover:bg-dark-on-surface transition-colors font-label text-label-md"
            >
              <Sparkles className="w-4 h-4" aria-hidden="true" />
              Open AI Trip Planner
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
            {trips.map((trip) => (
              <SavedTripCard
                key={trip.id}
                trip={trip}
                isDeleting={deletingId === trip.id}
                confirmingDelete={confirmDeleteId === trip.id}
                onViewTrip={handleViewTrip}
                onRequestDelete={(id) => setConfirmDeleteId(id)}
                onConfirmDelete={handleConfirmDelete}
                onCancelDelete={() => setConfirmDeleteId('')}
              />
            ))}
          </div>
        )}
      </div>
    </WorkspaceLayout>
  )
}
