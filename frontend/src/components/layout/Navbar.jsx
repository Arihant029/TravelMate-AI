
import { Link, useLocation } from 'react-router-dom'
import { LogOut } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { BrandLogo } from '../ui/BrandLogo'
import { Button } from '../ui/Button'

const NAV_ITEMS = [
  { label: 'Home', to: '/' },
  { label: 'Explore', to: '/explore' },
  { label: 'AI Planner', to: '/planner' },
  { label: 'My Trips', to: '/my-trips' },
]

/**
 * Floating translucent pill navigation bar matching the Stitch Cinematic Dark homepage.
 */
export function Navbar({ onGetStarted }) {

  const location = useLocation()
  const isHome = location.pathname === '/'
  const { isAuthenticated, displayName, initials, signOut } = useAuth()

  const handleAnchorClick = (e, item) => {

    if (isHome && item.href) {
      e.preventDefault()
      const target = document.querySelector(item.href)
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' })
      }
    }
  }

  return (
    <header className="fixed top-4 inset-x-0 z-50 px-4 sm:px-8 xl:px-14 pointer-events-none">
      <div className="max-w-[1600px] mx-auto pointer-events-auto rounded-full bg-dark-surface-card/85 backdrop-blur-xl border border-dark-outline-variant shadow-lg px-4 sm:px-6 h-16 flex items-center justify-between gap-2 sm:gap-gutter-md">
        <Link
          to="/"
          onClick={(e) => {
            if (isHome) {
              e.preventDefault()
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }
          }}
          className="flex items-center gap-2.5 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dark-accent rounded-full py-1 pr-2"
        >
          <BrandLogo />
        </Link>

        <nav aria-label="Primary" className="hidden lg:flex items-center gap-gutter-xl">
          {NAV_ITEMS.map((item, idx) => (
            <Link
              key={item.label}
              to={item.to}
              onClick={(e) => handleAnchorClick(e, item)}
              className={`font-label text-label-lg transition-colors ${
                idx === 0 && isHome
                  ? 'text-dark-on-surface hover:text-dark-accent'
                  : 'text-dark-on-surface-variant hover:text-dark-on-surface'
              }`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="flex items-center gap-gutter-sm">
          {isAuthenticated ? (
            <div className="flex items-center gap-2">
              <Link
                to="/profile"
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-dark-surface-secondary border border-dark-outline-variant text-dark-on-surface hover:border-dark-accent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dark-accent"
              >
                <span className="w-6 h-6 rounded-full bg-dark-accent-container text-dark-accent font-label text-label-sm flex items-center justify-center">
                  {initials}
                </span>
                <span className="hidden sm:inline font-label text-label-md max-w-[130px] truncate">
                  {displayName}
                </span>
              </Link>
              <button
                type="button"
                onClick={() => signOut()}
                aria-label="Log out"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-full font-label text-label-md text-dark-on-surface-variant hover:text-dark-on-surface hover:bg-dark-surface-secondary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dark-accent"
              >
                <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          ) : (
            <Link
              to="/auth"
              className="inline-flex px-4 py-2 rounded-full font-label text-label-lg text-dark-on-surface hover:bg-dark-surface-secondary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dark-accent"
            >
              Sign In
            </Link>
          )}
          <Button
            variant="primary"
            onClick={onGetStarted}
            className="hidden sm:inline-flex px-4 sm:px-5 py-2 sm:py-2.5"
          >
            Get Started
          </Button>
          
        </div>
      </div>

      </header>
  )
}



