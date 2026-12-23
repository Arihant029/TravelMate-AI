import { Link, useLocation } from 'react-router-dom'

const FOOTER_LINKS = [
  { label: 'How It Works', to: '/how-it-works' },
  { label: 'Workspace Preview', to: '/workspace' },
  { label: 'Home', to: '/' },
  { label: 'Explore', to: '/explore' },
  { label: 'AI Planner', to: '/planner' },
  { label: 'My Trips', to: '/my-trips' },
  { label: 'Privacy Policy', to: '/privacy-policy' },
  { label: 'Terms of Service', to: '/terms' },
]

/**
 * Minimal editorial footer matching the Stitch Cinematic Dark homepage.
 */
export function Footer() {
  const location = useLocation()
  const isHome = location.pathname === '/'

  const handleLinkClick = (e, item) => {
    if (isHome && item.href) {
      e.preventDefault()
      const target = document.querySelector(item.href)
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' })
      }
    }
  }

  return (
    <footer className="bg-dark-surface-card border-t border-dark-outline-variant py-10">
      <div className="max-w-[1600px] mx-auto px-4 sm:px-8 xl:px-14 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
        <div className="flex items-center gap-3">
          <span className="font-headline text-title-lg text-dark-on-surface">
            TravelMate <span className="text-dark-accent">AI</span>
          </span>
          <span className="font-body text-body-sm text-dark-on-surface-variant">
            · Your Personal AI Travel Agent
          </span>
        </div>

        <nav aria-label="Footer" className="flex flex-wrap items-center gap-6">
          {FOOTER_LINKS.map((item) => (
            <Link
              key={item.label}
              to={item.to}
              onClick={(e) => handleLinkClick(e, item)}
              className="font-label text-label-md text-dark-on-surface-variant hover:text-dark-on-surface transition-colors"
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <span className="font-body text-body-sm text-dark-on-surface-variant">
          © 2026 TravelMate AI.
        </span>
      </div>
    </footer>
  )
}


