import { useState } from 'react'
import { NavLink, Link } from 'react-router-dom'
import {
  Compass,
  Home,
  LogIn,
  LogOut,
  MapPin,
  MessageSquareText,
  PanelLeft,
  Route as RouteIcon,
  Sparkles,
  Wallet,
} from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { BrandLogo } from '../ui/BrandLogo'

const WORKSPACE_NAV = [
  { label: 'Home', to: '/', icon: Home },
  { label: 'Explore', to: '/explore', icon: Compass },
  { label: 'AI Planner', to: '/planner', icon: Sparkles },
  { label: 'Itinerary', to: '/itinerary', icon: RouteIcon },
  { label: 'My Trips', to: '/my-trips', icon: MapPin },
  { label: 'Smart Budget', to: '/budget', icon: Wallet },
  { label: 'Concierge', to: '/concierge', icon: MessageSquareText },
]

/**
 * Reusable collapsible navigation sidebar extracted from the workspace Stitch designs
 * (AI Trip Planner, Explore Destinations, My Trips, Smart Budget, Profile).
 */
export function Sidebar() {
  const [collapsed, setCollapsed] = useState(false)
  const { isAuthenticated, displayName, initials, user, signOut } = useAuth()

  return (
    <aside
      className={`w-full ${
        collapsed ? 'lg:w-20' : 'lg:w-64'
      } min-h-0 lg:min-h-screen bg-dark-surface-card border-b lg:border-b-0 lg:border-r border-dark-outline-variant flex flex-col justify-between shrink-0 transition-all duration-200`}
    >
      <div className="p-4 lg:p-5 flex flex-row lg:flex-col items-center lg:items-stretch justify-between gap-4">
        <div className="flex items-center justify-between gap-2">
          <Link
            to="/"
            className="flex items-center gap-2.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-dark-accent rounded-full py-1"
          >
            <BrandLogo showLabel={!collapsed} />
          </Link>

          <button
            type="button"
            onClick={() => setCollapsed((prev) => !prev)}
            aria-label="Toggle sidebar"
            className="hidden lg:inline-flex items-center justify-center w-8 h-8 rounded-sm text-dark-on-surface-variant hover:text-dark-on-surface hover:bg-dark-surface-secondary transition-colors"
          >
            <PanelLeft className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        <nav
          aria-label="Workspace"
          className="hidden lg:flex lg:flex-col items-stretch gap-1.5"
        >
          {WORKSPACE_NAV.map((item) => {
            const Icon = item.icon
            return (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === '/'}
                className={({ isActive }) =>
                  `flex items-center gap-3 px-3 py-2.5 rounded-sm transition-colors ${
                    isActive
                      ? 'bg-dark-accent-container border border-dark-accent/35 text-dark-accent'
                      : 'text-dark-on-surface-variant hover:text-dark-on-surface hover:bg-dark-surface-secondary/70'
                  }`
                }
              >
                <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
                <span
                  className={`font-label text-label-lg whitespace-nowrap ${
                    collapsed ? 'lg:hidden' : ''
                  }`}
                >
                  {item.label}
                </span>
              </NavLink>
            )
          })}
        </nav>
      </div>

      {/* Authenticated user summary + logout or guest sign-in prompt */}
      <div className="flex flex-wrap flex-row lg:flex-col gap-1.5 m-3">
        {isAuthenticated ? (
          <>
            <Link
              to="/profile"
              className="flex p-2.5 rounded-md hover:bg-dark-surface-secondary/70 border border-transparent hover:border-dark-outline-variant items-center gap-3 transition-colors"
            >
              <div className="w-9 h-9 rounded-full bg-dark-accent-container border border-dark-accent/35 flex items-center justify-center text-dark-accent shrink-0">
                <span className="font-label text-label-md">{initials}</span>
              </div>
              <div
                className={`flex flex-col min-w-0 ${collapsed ? 'lg:hidden' : ''}`}
              >
                <span className="font-label text-label-md text-dark-on-surface truncate">
                  {displayName}
                </span>
                <span className="font-body text-body-sm text-dark-on-surface-variant truncate">
                  {user?.email || 'Signed in'}
                </span>
              </div>
            </Link>
            <button
              type="button"
              onClick={() => signOut()}
              className="flex items-center gap-3 px-3 py-2 rounded-sm text-dark-on-surface-variant hover:text-dark-on-surface hover:bg-dark-surface-secondary/70 transition-colors"
            >
              <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span
                className={`font-label text-label-md whitespace-nowrap ${
                  collapsed ? 'lg:hidden' : ''
                }`}
              >
                Logout
              </span>
            </button>
          </>
        ) : (
          <Link
            to="/auth"
            className="flex p-2.5 rounded-md bg-dark-surface-secondary/50 hover:bg-dark-surface-secondary border border-dark-outline-variant items-center gap-3 transition-colors"
          >
            <div className="w-9 h-9 rounded-full bg-dark-surface-card border border-dark-outline-variant flex items-center justify-center text-dark-accent shrink-0">
              <LogIn className="w-4 h-4" aria-hidden="true" />
            </div>
            <div
              className={`flex flex-col min-w-0 ${collapsed ? 'lg:hidden' : ''}`}
            >
              <span className="font-label text-label-md text-dark-on-surface truncate">
                Sign In / Sign Up
              </span>
              <span className="font-body text-body-sm text-dark-on-surface-variant truncate">
                Guest Mode
              </span>
            </div>
          </Link>
        )}
      </div>
    <div className="lg:hidden flex gap-3 px-4 pb-3 text-sm text-dark-accent">
  <Link to="/itinerary">Itinerary</Link>
  <Link to="/budget">Smart Budget</Link>
</div>
</aside>
  )
}


