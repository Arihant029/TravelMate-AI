import { useEffect, useState } from 'react'
import {
  AlertCircle,
  Check,
  Compass,
  Loader2,
  MapPin,
  Save,
  User,
  Wallet,
} from 'lucide-react'
import { WorkspaceLayout } from '../components/layout/WorkspaceLayout'
import { ToastBanner } from '../components/ui/ToastBanner'
import { useAuth } from '../hooks/useAuth'
import { fetchProfile, upsertProfile } from '../services/profileService'
import {
  ACCOMMODATION_OPTIONS,
  TRANSPORT_OPTIONS,
  TRAVEL_INTEREST_OPTIONS,
} from '../data/mockPlannerData'
import { formatINR } from '../utils/plannerHelpers'

const TRAVEL_STYLES = [
  'Budget Explorer',
  'Balanced Comfort',
  'Luxury & Boutique',
  'Adventure & Outdoors',
  'Slow Cultural',
]

const TRAVEL_PACES = ['Relaxed', 'Balanced', 'Fast-Paced']

const BUDGET_PRESETS = [15000, 25000, 50000, 100000]

function buildInitialForm(profile, fallbackName) {
  return {
    fullName: profile?.full_name || fallbackName || '',
    homeCity: profile?.home_city || '',
    preferredBudget:
      profile?.preferred_budget !== undefined && profile?.preferred_budget !== null
        ? String(profile.preferred_budget)
        : '25000',
    travelStyle: profile?.travel_style || 'Balanced Comfort',
    travelPace: profile?.travel_pace || 'Balanced',
    interests: Array.isArray(profile?.interests) ? profile.interests : [],
    preferredAccommodation: profile?.preferred_accommodation || 'AI Recommended',
    preferredTransport: profile?.preferred_transport || 'AI Recommended',
  }
}

export function ProfilePage() {
  const { user, displayName, initials } = useAuth()
  const [form, setForm] = useState(() => buildInitialForm(null, displayName))
  const [loading, setLoading] = useState(true)
  const [hasProfileRecord, setHasProfileRecord] = useState(false)
  const [saving, setSaving] = useState(false)
  const [loadError, setLoadError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [fieldErrors, setFieldErrors] = useState({})
  const [toast, setToast] = useState('')

  useEffect(() => {
    let cancelled = false
    fetchProfile().then(({ data, error }) => {
      if (cancelled) return
      if (error) {
        setLoadError(error.message || 'Unable to load your profile.')
      } else {
        setHasProfileRecord(Boolean(data))
        setForm(buildInitialForm(data, displayName))
      }
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [displayName])

  const handleFieldChange = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }))
    setFieldErrors((prev) => {
      if (!prev[field]) return prev
      const next = { ...prev }
      delete next[field]
      return next
    })
  }

  const toggleInterest = (interest) => {
    setForm((prev) => {
      const exists = prev.interests.includes(interest)
      return {
        ...prev,
        interests: exists
          ? prev.interests.filter((item) => item !== interest)
          : [...prev.interests, interest],
      }
    })
  }

  const validate = () => {
    const nextErrors = {}
    if (!form.fullName.trim()) {
      nextErrors.fullName = 'Full name is required.'
    }
    const parsedBudget = Number(form.preferredBudget)
    if (
      form.preferredBudget === '' ||
      !Number.isFinite(parsedBudget) ||
      parsedBudget < 0
    ) {
      nextErrors.preferredBudget = 'Enter a valid non-negative budget in INR.'
    }
    setFieldErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (saving || !validate()) return

    setSaving(true)
    setSaveError('')
    setToast('')

    const { data, error } = await upsertProfile({
      full_name: form.fullName.trim(),
      home_city: form.homeCity.trim(),
      preferred_budget: Math.round(Number(form.preferredBudget)),
      travel_style: form.travelStyle,
      travel_pace: form.travelPace,
      interests: form.interests,
      preferred_accommodation: form.preferredAccommodation,
      preferred_transport: form.preferredTransport,
    })

    if (error) {
      setSaveError(error.message || 'Unable to save profile changes.')
    } else {
      setHasProfileRecord(true)
      setForm(buildInitialForm(data, displayName))
      setToast('Travel profile saved.')
    }
    setSaving(false)
  }

  const numericBudget = Math.max(0, Number(form.preferredBudget) || 0)

  return (
    <WorkspaceLayout>
      <div className="max-w-5xl space-y-5 pb-8">
        {toast && <ToastBanner message={toast} onClose={() => setToast('')} />}

        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-dark-outline-variant pb-4">
          <div className="flex items-center gap-3.5">
            <div className="w-12 h-12 rounded-full bg-dark-accent-container border border-dark-accent/40 flex items-center justify-center text-dark-accent font-label text-title-md shrink-0">
              {initials}
            </div>
            <div>
              <span className="font-mono text-label-sm text-dark-accent uppercase">
                Personalised Companion
              </span>
              <h1 className="font-display text-display-sm text-dark-on-surface">
                Profile & Travel Preferences
              </h1>
            </div>
          </div>

          {!loading && !hasProfileRecord && !loadError && (
            <span className="font-body text-body-sm px-3 py-1.5 rounded-full bg-dark-surface-card border border-dark-outline-variant text-dark-on-surface-variant">
              New profile — save to store your preferences
            </span>
          )}
        </header>

        {(loadError || saveError) && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-dark-warning-container/80 border border-dark-warning/40 flex items-start gap-2.5 text-dark-warning"
          >
            <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
            <span className="font-body text-body-sm text-dark-on-surface">
              {saveError || loadError}
            </span>
          </div>
        )}

        {loading ? (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            <div className="h-72 rounded-lg bg-dark-surface-card border border-dark-outline-variant animate-pulse" />
            <div className="h-72 rounded-lg bg-dark-surface-card border border-dark-outline-variant animate-pulse" />
          </div>
        ) : (
          <form onSubmit={handleSubmit} noValidate className="space-y-5">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              {/* Personal Details */}
              <section className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 space-y-4">
                <div className="flex items-center gap-2 text-dark-on-surface">
                  <User className="w-4 h-4 text-dark-accent" aria-hidden="true" />
                  <h2 className="font-display text-title-md">Personal Details</h2>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="profile-full-name"
                    className="block font-label text-label-md text-dark-on-surface"
                  >
                    Full Name
                  </label>
                  <input
                    id="profile-full-name"
                    type="text"
                    value={form.fullName}
                    onChange={(e) => handleFieldChange('fullName', e.target.value)}
                    placeholder="Your name"
                    className="w-full px-3.5 py-2.5 rounded-md bg-dark-surface border border-dark-outline-variant text-dark-on-surface placeholder:text-dark-on-surface-variant/60 focus:outline-none focus:border-dark-accent font-body text-body-md"
                  />
                  {fieldErrors.fullName && (
                    <p className="font-body text-body-sm text-dark-warning">
                      {fieldErrors.fullName}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="profile-email"
                    className="block font-label text-label-md text-dark-on-surface-variant"
                  >
                    Email Address (Read-only)
                  </label>
                  <input
                    id="profile-email"
                    type="email"
                    value={user?.email || ''}
                    readOnly
                    disabled
                    className="w-full px-3.5 py-2.5 rounded-md bg-dark-surface-secondary/60 border border-dark-outline-variant text-dark-on-surface-variant cursor-not-allowed font-body text-body-md"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="profile-home-city"
                    className="block font-label text-label-md text-dark-on-surface"
                  >
                    Home City
                  </label>
                  <div className="relative">
                    <MapPin
                      className="w-4 h-4 text-dark-accent absolute left-3.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      id="profile-home-city"
                      type="text"
                      value={form.homeCity}
                      onChange={(e) => handleFieldChange('homeCity', e.target.value)}
                      placeholder="e.g., Bengaluru, New Delhi, Mumbai"
                      className="w-full pl-10 pr-3.5 py-2.5 rounded-md bg-dark-surface border border-dark-outline-variant text-dark-on-surface placeholder:text-dark-on-surface-variant/60 focus:outline-none focus:border-dark-accent font-body text-body-md"
                    />
                  </div>
                </div>
              </section>

              {/* Budget & Travel Style */}
              <section className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 space-y-4">
                <div className="flex items-center gap-2 text-dark-on-surface">
                  <Wallet className="w-4 h-4 text-dark-accent" aria-hidden="true" />
                  <h2 className="font-display text-title-md">
                    Budget & Travel Style
                  </h2>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="profile-budget"
                      className="font-label text-label-md text-dark-on-surface"
                    >
                      Preferred Trip Budget (INR)
                    </label>
                    <span className="font-mono text-label-md text-dark-accent">
                      {formatINR(numericBudget)}
                    </span>
                  </div>
                  <input
                    id="profile-budget"
                    type="number"
                    min="0"
                    step="500"
                    value={form.preferredBudget}
                    onChange={(e) =>
                      handleFieldChange('preferredBudget', e.target.value)
                    }
                    className="w-full px-3.5 py-2 rounded-md bg-dark-surface border border-dark-outline-variant text-dark-on-surface focus:outline-none focus:border-dark-accent font-mono text-body-md"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {BUDGET_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() =>
                          handleFieldChange('preferredBudget', String(preset))
                        }
                        className={`px-2.5 py-1 rounded-full font-mono text-label-sm border transition-colors ${
                          numericBudget === preset
                            ? 'bg-dark-accent-container border-dark-accent/60 text-dark-accent'
                            : 'bg-dark-surface border-dark-outline-variant text-dark-on-surface-variant hover:text-dark-on-surface'
                        }`}
                      >
                        {formatINR(preset)}
                      </button>
                    ))}
                  </div>
                  {fieldErrors.preferredBudget && (
                    <p className="font-body text-body-sm text-dark-warning">
                      {fieldErrors.preferredBudget}
                    </p>
                  )}
                </div>

                <div className="space-y-1.5">
                  <span className="block font-label text-label-md text-dark-on-surface">
                    Travel Style
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {TRAVEL_STYLES.map((style) => {
                      const active = form.travelStyle === style
                      return (
                        <button
                          key={style}
                          type="button"
                          onClick={() => handleFieldChange('travelStyle', style)}
                          className={`px-3 py-1.5 rounded-full font-label text-label-sm border transition-colors ${
                            active
                              ? 'bg-dark-accent-container border-dark-accent text-dark-accent'
                              : 'bg-dark-surface border-dark-outline-variant text-dark-on-surface-variant hover:text-dark-on-surface'
                          }`}
                        >
                          {style}
                        </button>
                      )
                    })}
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block font-label text-label-md text-dark-on-surface">
                    Travel Pace
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {TRAVEL_PACES.map((pace) => {
                      const active = form.travelPace === pace
                      return (
                        <button
                          key={pace}
                          type="button"
                          onClick={() => handleFieldChange('travelPace', pace)}
                          className={`px-3.5 py-1.5 rounded-full font-label text-label-sm border transition-colors ${
                            active
                              ? 'bg-dark-accent-container border-dark-accent text-dark-accent'
                              : 'bg-dark-surface border-dark-outline-variant text-dark-on-surface-variant hover:text-dark-on-surface'
                          }`}
                        >
                          {pace}
                        </button>
                      )
                    })}
                  </div>
                </div>
              </section>
            </div>

            {/* Interests, Stays & Transport */}
            <section className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 space-y-4">
              <div className="flex items-center gap-2 text-dark-on-surface">
                <Compass className="w-4 h-4 text-dark-accent" aria-hidden="true" />
                <h2 className="font-display text-title-md">
                  Interests, Stays & Transport
                </h2>
              </div>

              <div className="space-y-1.5">
                <span className="block font-label text-label-md text-dark-on-surface">
                  Travel Interests
                </span>
                <div className="flex flex-wrap gap-2">
                  {TRAVEL_INTEREST_OPTIONS.map((interest) => {
                    const selected = form.interests.includes(interest)
                    return (
                      <button
                        key={interest}
                        type="button"
                        onClick={() => toggleInterest(interest)}
                        className={`px-3 py-1.5 rounded-full font-label text-label-sm border transition-colors inline-flex items-center gap-1.5 ${
                          selected
                            ? 'bg-dark-accent-container border-dark-accent text-dark-accent'
                            : 'bg-dark-surface border-dark-outline-variant text-dark-on-surface-variant hover:text-dark-on-surface'
                        }`}
                      >
                        {selected && <Check className="w-3.5 h-3.5" aria-hidden="true" />}
                        {interest}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label
                    htmlFor="profile-accommodation"
                    className="block font-label text-label-md text-dark-on-surface"
                  >
                    Preferred Accommodation
                  </label>
                  <select
                    id="profile-accommodation"
                    value={form.preferredAccommodation}
                    onChange={(e) =>
                      handleFieldChange('preferredAccommodation', e.target.value)
                    }
                    className="w-full px-3.5 py-2.5 rounded-md bg-dark-surface border border-dark-outline-variant text-dark-on-surface focus:outline-none focus:border-dark-accent font-body text-body-md"
                  >
                    {ACCOMMODATION_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="profile-transport"
                    className="block font-label text-label-md text-dark-on-surface"
                  >
                    Preferred Transport
                  </label>
                  <select
                    id="profile-transport"
                    value={form.preferredTransport}
                    onChange={(e) =>
                      handleFieldChange('preferredTransport', e.target.value)
                    }
                    className="w-full px-3.5 py-2.5 rounded-md bg-dark-surface border border-dark-outline-variant text-dark-on-surface focus:outline-none focus:border-dark-accent font-body text-body-md"
                  >
                    {TRANSPORT_OPTIONS.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            <div className="flex items-center justify-end gap-3">
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 rounded-full bg-dark-accent text-dark-on-accent hover:bg-dark-on-surface disabled:opacity-60 transition-colors inline-flex items-center gap-2 font-label text-label-md"
              >
                {saving ? (
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                ) : (
                  <Save className="w-4 h-4" aria-hidden="true" />
                )}
                {saving ? 'Saving Preferences…' : 'Save Preferences'}
              </button>
            </div>
          </form>
        )}
      </div>
    </WorkspaceLayout>
  )
}
