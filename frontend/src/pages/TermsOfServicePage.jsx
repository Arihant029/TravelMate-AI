import { Link } from 'react-router-dom'
import { ArrowLeft, FileText } from 'lucide-react'
import { MarketingLayout } from '../components/layout/MarketingLayout'

export function TermsOfServicePage() {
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
            <FileText className="w-5 h-5 text-dark-accent" aria-hidden="true" />
            <span className="font-mono text-label-sm text-dark-accent uppercase">
              Legal &amp; Terms
            </span>
          </div>
          <h1 className="font-display text-display-md-mobile sm:text-display-sm text-dark-on-surface">
            Terms of Service
          </h1>
          <p className="font-body text-body-sm text-dark-on-surface-variant">
            Last updated: December 23, 2026
          </p>
        </div>

        <div className="space-y-6 font-body text-body-md text-dark-on-surface-variant leading-relaxed">
          <section className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 sm:p-6 space-y-2.5">
            <h2 className="font-headline text-title-lg text-dark-on-surface">
              1. Acceptance &amp; Service Scope
            </h2>
            <p>
              By accessing or using TravelMate AI, you agree to these Terms of
              Service. TravelMate AI is an AI-assisted travel planning and budget
              estimation workspace.
            </p>
          </section>

          <section className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 sm:p-6 space-y-2.5">
            <h2 className="font-headline text-title-lg text-dark-on-surface">
              2. AI-Generated Estimates &amp; Travel Disclaimers
            </h2>
            <ul className="list-disc pl-5 space-y-1.5">
              <li>
                All itineraries, transport fare ranges, stay rates, attraction
                fees, food estimates, and Concierge suggestions are{' '}
                <strong className="text-dark-on-surface">indicative estimates only</strong>{' '}
                and not live booking quotes, carrier schedules, or guaranteed
                availability.
              </li>
              <li>
                Weather forecasts are provided via Open-Meteo and are subject to
                provider forecast windows. Always verify bookings, local advisories,
                and visa/entry requirements independently before travel.
              </li>
            </ul>
          </section>

          <section className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 sm:p-6 space-y-2.5">
            <h2 className="font-headline text-title-lg text-dark-on-surface">
              3. Accounts &amp; Acceptable Use
            </h2>
            <p>
              You are responsible for maintaining the security of your Supabase /
              Google OAuth login credentials. Automated abuse, scraping, or
              attempting to bypass rate limits or security controls is prohibited.
            </p>
          </section>
        </div>
      </div>
    </MarketingLayout>
  )
}
