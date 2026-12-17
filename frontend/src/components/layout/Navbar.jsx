import { useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { LogOut, Menu, X } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { BrandLogo } from '../ui/BrandLogo'
import { Button } from '../ui/Button'

const NAV_ITEMS = [
  { label: 'Home', href: '#top', to: '/' },
  { label: 'Explore', href: '#destinations', to: '/explore' },
  { label: 'AI Planner', to: '/planner' },
  { label: 'My Trips', href: '#how-it-works', to: '/my-trips' },
]

/**
 * Floating translucent pill navigation bar matching the Stitch Cinematic Dark homepage.
 */
export function Navbar({ onGetStarted }) {
  const [mobileOpen, setMobileOpen] = useState(false)
  const location = useLocation()
  const isHome = location.pathname === '/'
  const { isAuthenticated, displayName, initials, signOut } = useAuth()

  const handleAnchorClick = (e, item) => {
    setMobileOpen(false)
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
      <div className="max-w-[1600px] mx-auto pointer-events-auto rounded-full bg-dark-surface-card/85 backdrop-blur-xl border border-dark-outline-variant shadow-lg px-4 sm:px-6 h-16 flex items-center justify-between gap-gutter-md">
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

        <nav aria-label="Primary" className="hidden md:flex items-center gap-gutter-xl">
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
            <div className="hidden sm:flex items-center gap-2">
              <Link
                to="/profile"
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-dark-surface-secondary border border-dark-outline-variant text-dark-on-surface hover:border-dark-accent transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dark-accent"
              >
                <span className="w-6 h-6 rounded-full bg-dark-accent-container text-dark-accent font-label text-label-sm flex items-center justify-center">
                  {initials}
                </span>
                <span className="font-label text-label-md max-w-[130px] truncate">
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
                Logout
              </button>
            </div>
          ) : (
            <Link
              to="/auth"
              className="hidden sm:inline-flex px-4 py-2 rounded-full font-label text-label-lg text-dark-on-surface hover:bg-dark-surface-secondary transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dark-accent"
            >
              Sign In
            </Link>
          )}
          <Button
            variant="primary"
            onClick={onGetStarted}
            className="px-4 sm:px-5 py-2 sm:py-2.5"
          >
            Get Started
          </Button>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="md:hidden inline-flex items-center justify-center w-9 h-9 rounded-full bg-dark-surface-secondary border border-dark-outline-variant text-dark-on-surface hover:border-dark-accent transition-colors"
          >
            {mobileOpen ? <X className="w-4 h-4" /> : <Menu className="w-4 h-4" />}
          </button>
        </div>
      </div>

      {mobileOpen && (
        <div className="md:hidden max-w-[1600px] mx-auto mt-2 pointer-events-auto rounded-lg bg-dark-surface-card/95 backdrop-blur-xl border border-dark-outline-variant shadow-xl p-4 flex flex-col gap-2">
          {NAV_ITEMS.map((item) => (
            <Link
              key={item.label}
              to={item.to}
              onClick={(e) => handleAnchorClick(e, item)}
              className="px-3 py-2 rounded-sm font-label text-label-lg text-dark-on-surface-variant hover:text-dark-on-surface hover:bg-dark-surface-secondary transition-colors"
            >
              {item.label}
            </Link>
          ))}
          {isAuthenticated ? (
            <div className="sm:hidden flex items-center justify-between gap-2 pt-2 mt-1 border-t border-dark-outline-variant">
              <Link
                to="/profile"
                onClick={() => setMobileOpen(false)}
                className="px-3 py-2 rounded-sm font-label text-label-lg text-dark-on-surface hover:bg-dark-surface-secondary transition-colors truncate"
              >
                {displayName}
              </Link>
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false)
                  signOut()
                }}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-sm font-label text-label-lg text-dark-accent hover:bg-dark-surface-secondary transition-colors"
              >
                <LogOut className="w-4 h-4" aria-hidden="true" />
                Logout
              </button>
            </div>
          ) : (
            <Link
              to="/auth"
              onClick={() => setMobileOpen(false)}
              className="sm:hidden px-3 py-2 rounded-sm font-label text-label-lg text-dark-accent hover:bg-dark-surface-secondary transition-colors"
            >
              Sign In
            </Link>
          )}
        </div>
      )}
    </header>
  )
}
