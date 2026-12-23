import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  ArrowLeft,
  Compass,
  Loader2,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { BrandLogo } from '../components/ui/BrandLogo'
import { TRAVEL_MEDIA } from '../data/travelMedia'
import { useAuth } from '../hooks/useAuth'

/**
 * Split-screen cinematic authentication page with Continue with Google.
 */
export function AuthPage() {
  const navigate = useNavigate()
  const { isAuthenticated, isConfigured, signInWithGoogle } = useAuth()

  const [googleSubmitting, setGoogleSubmitting] = useState(false)
  const [authError, setAuthError] = useState('')

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/', { replace: true })
    }
  }, [isAuthenticated, navigate])

  const handleGoogleSignIn = async () => {
    if (googleSubmitting) return
    setAuthError('')
    setGoogleSubmitting(true)
    try {
      const { error } = await signInWithGoogle()
      if (error) {
        setAuthError(error.message || 'Unable to sign in with Google.')
        setGoogleSubmitting(false)
      }
    } catch (err) {
      setAuthError(err?.message || 'Unexpected error during Google sign in.')
      setGoogleSubmitting(false)
    }
  }

  return (
    <main className="min-h-screen grid grid-cols-1 lg:grid-cols-12 bg-dark-surface text-dark-on-surface">
      {/* Left Section: Immersive Cinematic Landscape */}
      <section
        aria-label="TravelMate AI brand showcase"
        className="relative lg:col-span-6 xl:col-span-7 min-h-[260px] lg:min-h-screen flex flex-col justify-between p-6 sm:p-10 xl:p-14 overflow-hidden"
      >
        <img
          src={TRAVEL_MEDIA.heroCoastal.src}
          alt={TRAVEL_MEDIA.heroCoastal.alt}
          decoding="async"
          className="absolute inset-0 z-0 w-full h-full object-cover object-center"
        />
        <div
          className="absolute inset-0 z-0"
          style={{
            background:
              'linear-gradient(180deg, rgba(16,20,24,0.55) 0%, rgba(16,20,24,0.75) 60%, rgba(16,20,24,0.95) 100%)',
          }}
        />

        <div className="relative z-10 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dark-accent rounded-full"
          >
            <BrandLogo />
          </Link>

          <Link
            to="/"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-dark-surface-card/85 backdrop-blur-md border border-dark-outline-variant text-dark-on-surface hover:border-dark-accent transition-colors font-label text-label-sm"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-dark-accent" aria-hidden="true" />
            Back to Home
          </Link>
        </div>

        <div className="relative z-10 max-w-xl space-y-4 pt-12 lg:pt-0">
          <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-dark-accent-container/80 border border-dark-accent/40 text-dark-accent font-mono text-label-sm uppercase">
            <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
            Personalised AI Travel Workspace
          </span>
          <h1 className="font-display text-display-md-mobile sm:text-display-sm text-dark-on-surface text-balance">
            Your journeys, budgets, and AI concierge — synced securely.
          </h1>
          <p className="font-body text-body-md text-dark-on-surface-variant">
            Sign in with Google to save itineraries, track real INR trip expenses,
            and carry your travel preferences across every destination.
          </p>
          <div className="flex flex-wrap items-center gap-4 pt-2 text-body-sm text-dark-on-surface-variant">
            <span className="inline-flex items-center gap-1.5">
              <Compass className="w-4 h-4 text-dark-accent" aria-hidden="true" />
              Guest planning remains open
            </span>
            <span className="inline-flex items-center gap-1.5">
              <ShieldCheck className="w-4 h-4 text-dark-accent" aria-hidden="true" />
              Owner-only Supabase RLS
            </span>
          </div>
        </div>
      </section>

      {/* Right Section: Google Sign-In Card */}
      <section
        aria-label="Sign in"
        className="lg:col-span-6 xl:col-span-5 flex items-center justify-center p-6 sm:p-10 xl:p-14"
      >
        <div className="w-full max-w-md rounded-lg bg-dark-surface-card border border-dark-outline-variant p-6 sm:p-8 shadow-xl space-y-6">
          <div className="space-y-1.5">
            <span className="font-mono text-label-sm text-dark-accent uppercase">
              TravelMate AI Account
            </span>
            <h2 className="font-headline text-headline-md text-dark-on-surface">
              Sign in to continue
            </h2>
            <p className="font-body text-body-sm text-dark-on-surface-variant">
              Use your Google account to access My Trips, Profile preferences, and
              saved expense tracking.
            </p>
          </div>

          {!isConfigured && (
            <div
              role="status"
              className="p-3.5 rounded-md bg-dark-warning-container/70 border border-dark-warning/40 flex items-start gap-2.5"
            >
              <AlertCircle
                className="w-4 h-4 text-dark-warning shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-label-sm text-dark-warning">
                  Supabase Auth Not Configured
                </span>
                <p className="font-body text-body-sm text-dark-on-surface-variant">
                  Add <code className="font-mono">VITE_SUPABASE_URL</code> and{' '}
                  <code className="font-mono">VITE_SUPABASE_ANON_KEY</code> to{' '}
                  <code className="font-mono">frontend/.env</code> to enable Google
                  sign-in. Guest planning and Explore remain available.
                </p>
              </div>
            </div>
          )}

          {authError && (
            <div
              role="alert"
              className="p-3 rounded-sm bg-dark-warning-container/80 border border-dark-warning/40 flex items-start gap-2 text-dark-warning"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span className="font-body text-body-sm text-dark-on-surface">
                {authError}
              </span>
            </div>
          )}

          <button
            type="button"
            disabled={googleSubmitting || !isConfigured}
            onClick={handleGoogleSignIn}
            className="w-full py-3 px-4 rounded-full bg-dark-accent text-dark-on-accent hover:bg-dark-on-surface disabled:opacity-55 transition-colors inline-flex items-center justify-center gap-2.5 font-label text-label-md shadow-sm"
          >
            {googleSubmitting ? (
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
            ) : (
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="currentColor"
                  d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
                />
              </svg>
            )}
            <span>
              {googleSubmitting ? 'Redirecting to Google…' : 'Continue with Google'}
            </span>
          </button>

          <p className="font-body text-[12px] text-dark-on-surface-variant text-center">
            By continuing, you agree to our{' '}
            <Link to="/terms" className="text-dark-accent hover:underline">
              Terms of Service
            </Link>{' '}
            and{' '}
            <Link to="/privacy-policy" className="text-dark-accent hover:underline">
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </section>
    </main>
  )
}
