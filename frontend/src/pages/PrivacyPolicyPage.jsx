import { Link } from 'react-router-dom'
import { ArrowLeft, ShieldCheck } from 'lucide-react'
import { MarketingLayout } from '../components/layout/MarketingLayout'

export function PrivacyPolicyPage() {
  return (
    <MarketingLayout>
      <div className="max-w-4xl mx-auto px-4 sm:px-8 pt-28 pb-16 space-y-8">
        <div className="space-y-3 border-b border-dark-outline-variant pb-6">
          <Link
            to="/"
            className="inline-flex items-center gap-1.5 font-label text-label-md text-dark-accent hover:text-dark-on-surface transition-colors"
          >
            <ArrowLeft className="w-4 h-4" aria-hidden="true" />
            Back to Home
          </Link>
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="w-5 h-5 text-dark-accent" aria-hidden="true" />
            <span className="font-mono text-label-sm text-dark-accent uppercase">
              Legal &amp; Privacy
            </span>
          </div>
          <h1 className="font-display text-display-md-mobile sm:text-display-sm text-dark-on-surface">
            Privacy Policy
          </h1>
          <p className="font-body text-body-sm text-dark-on-surface-variant">
            Last updated: December 23, 2026
          </p>
        </div>

        <div className="space-y-6 font-body text-body-md text-dark-on-surface-variant leading-relaxed">
          <section className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 sm:p-6 space-y-2.5">
            <h2 className="font-headline text-title-lg text-dark-on-surface">
              1. Information We Collect
            </h2>
            <p>
              TravelMate AI collects only the information needed to provide trip
              planning, saved itineraries, and budget tracking:
            </p>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong className="text-dark-on-surface">Account &amp; Authentication Data:</strong>{' '}
                When you sign in with email/password or Google OAuth via Supabase
                Authentication, we receive your account identifier, email address,
                and display name.
              </li>
              <li>
                <strong className="text-dark-on-surface">Travel Profile &amp; Preferences:</strong>{' '}
                Optional preferences you save on your Profile page (home city,
                preferred INR budget, travel style, travel pace, interests, stays,
                and transport preferences).
              </li>
              <li>
                <strong className="text-dark-on-surface">Trip &amp; Expense Data:</strong>{' '}
                Trip inputs, generated itineraries, and actual INR expenses you
                choose to save to your account.
              </li>
              <li>
                <strong className="text-dark-on-surface">Browser Session Storage:</strong>{' '}
                Active planner inputs, generated itineraries, and chat history are
                temporarily stored in your browser&apos;s <code className="font-mono text-dark-accent">sessionStorage</code>{' '}
                and isolated per signed-in account.
              </li>
            </ul>
          </section>

          <section className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 sm:p-6 space-y-2.5">
            <h2 className="font-headline text-title-lg text-dark-on-surface">
              2. How We Use AI &amp; Third-Party Services
            </h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                <strong className="text-dark-on-surface">Google Gemini API:</strong>{' '}
                Used on our backend server to generate itineraries and AI Concierge
                responses. Personal identifiers such as your email address, full
                name, and user ID are stripped before sending trip context to Gemini.
              </li>
              <li>
                <strong className="text-dark-on-surface">Supabase:</strong>{' '}
                Provides authentication (including Google OAuth) and PostgreSQL
                storage for saved trips, profiles, and expenses, protected by
                owner-only Row Level Security (RLS).
              </li>
              <li>
                <strong className="text-dark-on-surface">Open-Meteo, OpenStreetMap Nominatim, OSRM &amp; Wikimedia:</strong>{' '}
                Used for destination geocoding, weather forecasts, interactive map
                pins, optional road distance/duration estimates, and destination photography.
              </li>
              <li>
                <strong className="text-dark-on-surface">RouteAnyDay (Optional Live Search):</strong>{' '}
                When enabled, processes non-personal route, date, and guest-count
                queries to retrieve live flight and hotel quotes with external
                booking links.
              </li>
            </ul>
          </section>

          <section className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 sm:p-6 space-y-2.5">
            <h2 className="font-headline text-title-lg text-dark-on-surface">
              3. Data Security &amp; Your Controls
            </h2>
            <p>
              You can use guest mode without creating an account. Authenticated
              users can update profile preferences, delete saved trips, and remove
              logged expenses at any time. API keys and service credentials are
              never exposed in browser code.
            </p>
          </section>
        </div>
      </div>
    </MarketingLayout>
  )
}
