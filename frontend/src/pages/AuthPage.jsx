import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Lock,
  Mail,
  Sparkles,
  User,
  Wallet,
} from 'lucide-react'
import { BrandLogo } from '../components/ui/BrandLogo'
import { TRAVEL_MEDIA } from '../data/travelMedia'
import { useAuth } from '../hooks/useAuth'
import {
  validateRegisterForm,
  validateSignInForm,
} from '../utils/authValidation'

/**
 * Split-screen cinematic Login & Registration page matching
 * `design-references/.../login_registration/code.html` (without Google OAuth).
 */
export function AuthPage({ defaultMode = 'signin' }) {
  const location = useLocation()
  const navigate = useNavigate()
  const {
    isAuthenticated,
    isConfigured,
    signInWithEmail,
    signUpWithEmail,
    signInWithGoogle,
  } = useAuth()

  const initialMode =
    location.pathname === '/register' || location.state?.mode === 'register'
      ? 'register'
      : defaultMode

  const [mode, setMode] = useState(initialMode)
  const [submitting, setSubmitting] = useState(false)
  const [googleSubmitting, setGoogleSubmitting] = useState(false)
  const [authError, setAuthError] = useState('')
  const [authSuccess, setAuthSuccess] = useState('')

  // Sign In state
  const [signinEmail, setSigninEmail] = useState('')
  const [signinPassword, setSigninPassword] = useState('')
  const [showSigninPassword, setShowSigninPassword] = useState(false)

  // Register state
  const [regName, setRegName] = useState('')
  const [regEmail, setRegEmail] = useState('')
  const [regPassword, setRegPassword] = useState('')
  const [regConfirm, setRegConfirm] = useState('')
  const [showRegPassword, setShowRegPassword] = useState(false)
  const [showRegConfirm, setShowRegConfirm] = useState(false)

  const [fieldErrors, setFieldErrors] = useState({})

  const redirectTo = location.state?.from || '/planner'

  useEffect(() => {
    if (isAuthenticated) {
      navigate(redirectTo, { replace: true })
    }
  }, [isAuthenticated, navigate, redirectTo])

  const switchMode = (nextMode) => {
    setMode(nextMode)
    setFieldErrors({})
    setAuthError('')
    setAuthSuccess('')
  }

  const handleSignIn = async (e) => {
    e.preventDefault()
    setAuthError('')
    setAuthSuccess('')

    const formData = new FormData(e.currentTarget)
    const email = String(formData.get('email') ?? signinEmail).trim()
    const password = String(formData.get('password') ?? signinPassword)

    const errs = validateSignInForm({ email, password })
    setFieldErrors(errs)
    if (Object.keys(errs).length > 0) return

    setSubmitting(true)
    try {
      const { error } = await signInWithEmail({
        email,
        password,
      })
      if (error) {
        setAuthError(error.message || 'Unable to sign in. Check your credentials.')
        return
      }
      navigate(redirectTo, { replace: true })
    } catch (err) {
      setAuthError(err?.message || 'Unexpected error during sign in.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleRegister = async (e) => {
    e.preventDefault()
    setAuthError('')
    setAuthSuccess('')

    const errs = validateRegisterForm({
      fullName: regName,
      email: regEmail,
      password: regPassword,
      confirmPassword: regConfirm,
    })
    setFieldErrors(errs)
    if (Object.keys(errs).length > 0) return

    setSubmitting(true)
    try {
      const { data, error } = await signUpWithEmail({
        fullName: regName.trim(),
        email: regEmail.trim(),
        password: regPassword,
      })
      if (error) {
        setAuthError(error.message || 'Unable to create account.')
        return
      }

      if (data?.session) {
        navigate(redirectTo, { replace: true })
      } else {
        setAuthSuccess(
          `Account created for ${regEmail.trim()}. Please check your inbox to verify your email address before signing in.`,
        )
        setMode('signin')
        setSigninEmail(regEmail.trim())
        setRegPassword('')
        setRegConfirm('')
      }
    } catch (err) {
      setAuthError(err?.message || 'Unexpected error during registration.')
    } finally {
      setSubmitting(false)
    }
  }

  const handleGoogleSignIn = async () => {
    if (googleSubmitting || submitting) return
    setAuthError('')
    setAuthSuccess('')
    setGoogleSubmitting(true)
    try {
      const { error } = await signInWithGoogle(redirectTo)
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
        className="relative lg:col-span-6 xl:col-span-7 min-h-[280px] lg:min-h-screen flex flex-col justify-between p-6 sm:p-10 xl:p-14 overflow-hidden"
      >
        <img
          src={TRAVEL_MEDIA.heroCoastal.src}
          alt={TRAVEL_MEDIA.heroCoastal.alt}
          className="absolute inset-0 z-0 w-full h-full object-cover object-center"
        />
        <div
          className="absolute inset-0 z-[1] bg-gradient-to-t from-dark-surface via-dark-surface/65 to-dark-surface/40"
          aria-hidden="true"
        />

        {/* Top Brand Bar */}
        <div className="relative z-10 flex items-center justify-between gap-4">
          <Link
            to="/"
            className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-full bg-dark-surface/65 backdrop-blur-md border border-dark-outline/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dark-accent"
          >
            <BrandLogo size="sm" />
          </Link>

          <Link
            to="/"
            className="px-3.5 py-2 rounded-full bg-dark-surface/65 backdrop-blur-md border border-dark-outline/70 text-dark-on-surface hover:border-dark-accent transition-colors font-label text-label-sm whitespace-nowrap"
          >
            Back to Home
          </Link>
        </div>

        {/* Bottom Editorial Copy */}
        <div className="relative z-10 flex flex-col gap-4 max-w-xl pt-10">
          <div className="inline-flex items-center gap-2 self-start px-3 py-1 rounded-full bg-dark-surface/75 backdrop-blur-md border border-dark-outline/70">
            <span className="w-2 h-2 rounded-full bg-dark-accent" aria-hidden="true" />
            <span className="font-mono text-label-sm text-dark-accent uppercase">
              Personal AI Travel Agent
            </span>
          </div>

          <h1 className="font-display text-display-md-mobile md:text-display-md text-dark-on-surface text-balance">
            Every great journey begins somewhere.
          </h1>

          <p className="font-body text-body-lg text-dark-on-surface/90 text-pretty">
            Sign in to manage your saved itineraries, smart budgets, and travel
            preferences—or continue exploring as a guest anytime.
          </p>

          <div className="pt-2 flex flex-wrap items-center gap-3">
            <div className="px-3.5 py-2 rounded-md bg-dark-surface/75 backdrop-blur-md border border-dark-outline-variant flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-dark-accent shrink-0" aria-hidden="true" />
              <span className="font-label text-label-sm text-dark-on-surface whitespace-nowrap">
                AI-Curated Itineraries
              </span>
            </div>
            <div className="px-3.5 py-2 rounded-md bg-dark-surface/75 backdrop-blur-md border border-dark-outline-variant flex items-center gap-2">
              <Wallet className="w-4 h-4 text-dark-accent shrink-0" aria-hidden="true" />
              <span className="font-label text-label-sm text-dark-on-surface whitespace-nowrap">
                Smart INR Budgets
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* Right Section: Authentication Card */}
      <section
        aria-label="Authentication form"
        className="lg:col-span-6 xl:col-span-5 bg-dark-surface flex items-center justify-center p-6 sm:p-10 xl:p-14"
      >
        <div className="w-full max-w-md rounded-xl bg-dark-surface-card/90 backdrop-blur-md border border-dark-outline-variant p-6 sm:p-8 shadow-xl flex flex-col gap-5">
          {/* Card Header + Logo + Segmented Mode Toggle */}
          <div className="flex items-center justify-between gap-3">
            <BrandLogo size="sm" />

            <div
              role="tablist"
              aria-label="Authentication mode"
              className="inline-flex items-center p-1 rounded-full bg-dark-surface border border-dark-outline-variant"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'signin'}
                onClick={() => switchMode('signin')}
                className={`px-3 py-1 rounded-full transition-colors font-label text-label-sm whitespace-nowrap ${
                  mode === 'signin'
                    ? 'bg-dark-accent text-dark-on-accent'
                    : 'text-dark-on-surface-variant hover:text-dark-on-surface'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'register'}
                onClick={() => switchMode('register')}
                className={`px-3 py-1 rounded-full transition-colors font-label text-label-sm whitespace-nowrap ${
                  mode === 'register'
                    ? 'bg-dark-accent text-dark-on-accent'
                    : 'text-dark-on-surface-variant hover:text-dark-on-surface'
                }`}
              >
                Register
              </button>
            </div>
          </div>

          {/* Unconfigured Supabase Graceful State */}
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
                  <code className="font-mono">frontend/.env</code> to enable live
                  sign-in. Guest planning and Explore remain fully available.
                </p>
              </div>
            </div>
          )}

          {/* Error & Success Banners */}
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

          {authSuccess && (
            <div
              role="status"
              className="p-3 rounded-sm bg-dark-accent-container border border-dark-accent/40 flex items-start gap-2 text-dark-accent"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
              <span className="font-body text-body-sm text-dark-on-surface">
                {authSuccess}
              </span>
            </div>
          )}

          {mode === 'signin' ? (
            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-1">
                <h2 className="font-headline text-headline-md text-dark-on-surface">
                  Welcome back
                </h2>
                <p className="font-body text-body-sm text-dark-on-surface-variant">
                  Sign in with Google or your email and password to access your
                  TravelMate AI account.
                </p>
              </div>

              <button
                type="button"
                disabled={googleSubmitting || submitting || !isConfigured}
                onClick={handleGoogleSignIn}
                className="w-full py-2.5 px-4 rounded-full bg-dark-surface border border-dark-outline-variant hover:border-dark-accent text-dark-on-surface disabled:opacity-55 transition-colors inline-flex items-center justify-center gap-2.5 font-label text-label-md"
              >
                {googleSubmitting ? (
                  <Loader2 className="w-4 h-4 animate-spin text-dark-accent" aria-hidden="true" />
                ) : (
                  <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="#EA4335"
                      d="M12 10.2v3.9h5.5c-.2 1.3-1.5 3.9-5.5 3.9-3.3 0-6-2.7-6-6s2.7-6 6-6c1.9 0 3.1.8 3.8 1.5l2.6-2.5C16.8 3.5 14.6 2.5 12 2.5 6.8 2.5 2.5 6.8 2.5 12s4.3 9.5 9.5 9.5c5.5 0 9.1-3.9 9.1-9.3 0-.6-.1-1.1-.2-1.6H12z"
                    />
                  </svg>
                )}
                <span>
                  {googleSubmitting ? 'Redirecting to Google…' : 'Continue with Google'}
                </span>
              </button>

              <div className="flex items-center gap-3">
                <div className="h-px flex-1 bg-dark-outline-variant" />
                <span className="font-mono text-[11px] uppercase text-dark-on-surface-variant">
                  or email
                </span>
                <div className="h-px flex-1 bg-dark-outline-variant" />
              </div>

              <form onSubmit={handleSignIn} noValidate className="flex flex-col gap-4">
                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-dark-on-surface">
                    Email address
                  </span>
                  <div className="relative flex items-center">
                    <Mail
                      className="w-4 h-4 absolute left-3.5 text-dark-on-surface-variant pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="email"
                      name="email"
                      autoComplete="username"
                      value={signinEmail}
                      onChange={(e) => setSigninEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full pl-10 pr-4 py-2.5 rounded-sm bg-dark-surface border border-dark-outline text-dark-on-surface placeholder:text-dark-on-surface-variant font-body text-body-md focus:border-dark-accent focus:ring-0"
                    />
                  </div>
                  {fieldErrors.email && (
                    <span role="alert" className="text-body-sm text-dark-warning">
                      {fieldErrors.email}
                    </span>
                  )}
                </label>

                <label className="flex flex-col gap-1.5">
                  <span className="font-label text-label-md text-dark-on-surface">
                    Password
                  </span>
                  <div className="relative flex items-center">
                    <Lock
                      className="w-4 h-4 absolute left-3.5 text-dark-on-surface-variant pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type={showSigninPassword ? 'text' : 'password'}
                      name="password"
                      autoComplete="current-password"
                      value={signinPassword}
                      onChange={(e) => setSigninPassword(e.target.value)}
                      placeholder="Enter your password"
                      className="w-full pl-10 pr-11 py-2.5 rounded-sm bg-dark-surface border border-dark-outline text-dark-on-surface placeholder:text-dark-on-surface-variant font-body text-body-md focus:border-dark-accent focus:ring-0"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSigninPassword((v) => !v)}
                      aria-label={
                        showSigninPassword ? 'Hide password' : 'Show password'
                      }
                      className="absolute right-3 text-dark-on-surface-variant hover:text-dark-accent transition-colors"
                    >
                      {showSigninPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <span role="alert" className="text-body-sm text-dark-warning">
                      {fieldErrors.password}
                    </span>
                  )}
                </label>

                <button
                  type="submit"
                  disabled={submitting || !isConfigured}
                  className="w-full py-3 rounded-full bg-dark-accent text-dark-on-accent hover:bg-dark-on-surface disabled:opacity-50 transition-colors shadow-sm inline-flex items-center justify-center gap-2 font-label text-label-lg"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{submitting ? 'Signing In…' : 'Sign In'}</span>
                </button>
              </form>

              <p className="text-center font-body text-body-sm text-dark-on-surface-variant">
                New to TravelMate AI?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="text-dark-accent hover:text-dark-on-surface font-label text-label-sm transition-colors"
                >
                  Create an Account
                </button>
              </p>
            </div>
          ) : (
            <div className="flex flex-col gap-5">
              <div className="flex flex-col gap-1">
                <h2 className="font-headline text-headline-md text-dark-on-surface">
                  Create an Account
                </h2>
                <p className="font-body text-body-sm text-dark-on-surface-variant">
                  Start planning intelligent itineraries and smart trip budgets in
                  seconds.
                </p>
              </div>

              <form onSubmit={handleRegister} noValidate className="flex flex-col gap-3.5">
                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-dark-on-surface">
                    Full name
                  </span>
                  <div className="relative flex items-center">
                    <User
                      className="w-4 h-4 absolute left-3.5 text-dark-on-surface-variant pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={regName}
                      onChange={(e) => setRegName(e.target.value)}
                      placeholder="Aarav Rao"
                      className="w-full pl-10 pr-4 py-2.5 rounded-sm bg-dark-surface border border-dark-outline text-dark-on-surface placeholder:text-dark-on-surface-variant font-body text-body-md focus:border-dark-accent focus:ring-0"
                    />
                  </div>
                  {fieldErrors.fullName && (
                    <span role="alert" className="text-body-sm text-dark-warning">
                      {fieldErrors.fullName}
                    </span>
                  )}
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-dark-on-surface">
                    Email address
                  </span>
                  <div className="relative flex items-center">
                    <Mail
                      className="w-4 h-4 absolute left-3.5 text-dark-on-surface-variant pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type="email"
                      value={regEmail}
                      onChange={(e) => setRegEmail(e.target.value)}
                      placeholder="you@example.com"
                      className="w-full pl-10 pr-4 py-2.5 rounded-sm bg-dark-surface border border-dark-outline text-dark-on-surface placeholder:text-dark-on-surface-variant font-body text-body-md focus:border-dark-accent focus:ring-0"
                    />
                  </div>
                  {fieldErrors.email && (
                    <span role="alert" className="text-body-sm text-dark-warning">
                      {fieldErrors.email}
                    </span>
                  )}
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-dark-on-surface">
                    Password
                  </span>
                  <div className="relative flex items-center">
                    <Lock
                      className="w-4 h-4 absolute left-3.5 text-dark-on-surface-variant pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type={showRegPassword ? 'text' : 'password'}
                      value={regPassword}
                      onChange={(e) => setRegPassword(e.target.value)}
                      placeholder="Minimum 8 characters"
                      className="w-full pl-10 pr-11 py-2.5 rounded-sm bg-dark-surface border border-dark-outline text-dark-on-surface placeholder:text-dark-on-surface-variant font-body text-body-md focus:border-dark-accent focus:ring-0"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegPassword((v) => !v)}
                      aria-label={
                        showRegPassword ? 'Hide password' : 'Show password'
                      }
                      className="absolute right-3 text-dark-on-surface-variant hover:text-dark-accent transition-colors"
                    >
                      {showRegPassword ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  {fieldErrors.password && (
                    <span role="alert" className="text-body-sm text-dark-warning">
                      {fieldErrors.password}
                    </span>
                  )}
                </label>

                <label className="flex flex-col gap-1">
                  <span className="font-label text-label-md text-dark-on-surface">
                    Confirm password
                  </span>
                  <div className="relative flex items-center">
                    <Lock
                      className="w-4 h-4 absolute left-3.5 text-dark-on-surface-variant pointer-events-none"
                      aria-hidden="true"
                    />
                    <input
                      type={showRegConfirm ? 'text' : 'password'}
                      value={regConfirm}
                      onChange={(e) => setRegConfirm(e.target.value)}
                      placeholder="Re-enter password"
                      className="w-full pl-10 pr-11 py-2.5 rounded-sm bg-dark-surface border border-dark-outline text-dark-on-surface placeholder:text-dark-on-surface-variant font-body text-body-md focus:border-dark-accent focus:ring-0"
                    />
                    <button
                      type="button"
                      onClick={() => setShowRegConfirm((v) => !v)}
                      aria-label={
                        showRegConfirm
                          ? 'Hide confirm password'
                          : 'Show confirm password'
                      }
                      className="absolute right-3 text-dark-on-surface-variant hover:text-dark-accent transition-colors"
                    >
                      {showRegConfirm ? (
                        <EyeOff className="w-4 h-4" />
                      ) : (
                        <Eye className="w-4 h-4" />
                      )}
                    </button>
                  </div>
                  {fieldErrors.confirmPassword && (
                    <span role="alert" className="text-body-sm text-dark-warning">
                      {fieldErrors.confirmPassword}
                    </span>
                  )}
                </label>

                <button
                  type="submit"
                  disabled={submitting || !isConfigured}
                  className="mt-1 w-full py-3 rounded-full bg-dark-accent text-dark-on-accent hover:bg-dark-on-surface disabled:opacity-50 transition-colors shadow-sm inline-flex items-center justify-center gap-2 font-label text-label-lg"
                >
                  {submitting && <Loader2 className="w-4 h-4 animate-spin" />}
                  <span>{submitting ? 'Creating Account…' : 'Create Account'}</span>
                </button>
              </form>

              <p className="text-center font-body text-body-sm text-dark-on-surface-variant">
                Already have an account?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signin')}
                  className="text-dark-accent hover:text-dark-on-surface font-label text-label-sm transition-colors"
                >
                  Sign In
                </button>
              </p>
            </div>
          )}

          {/* Guest Escape Link */}
          <div className="pt-3 border-t border-dark-outline-variant text-center">
            <Link
              to="/planner"
              className="font-label text-label-sm text-dark-on-surface-variant hover:text-dark-accent transition-colors"
            >
              Continue as Guest to AI Trip Planner →
            </Link>
          </div>
        </div>
      </section>
    </main>
  )
}
