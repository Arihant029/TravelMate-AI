import { NavLink } from 'react-router-dom'
import { Home, Compass, Sparkles, MapPin, MessageSquareText } from 'lucide-react'

const items = [
  { label: 'Home', to: '/', icon: Home },
  { label: 'Explore', to: '/explore', icon: Compass },
  { label: 'Planner', to: '/planner', icon: Sparkles },
  { label: 'My Trips', to: '/my-trips', icon: MapPin },
  { label: 'Concierge', to: '/concierge', icon: MessageSquareText },
]

export function MobileNav() {
  return (
    <nav
      aria-label="Mobile navigation"
      className="lg:hidden fixed bottom-0 inset-x-0 z-50 grid grid-cols-5 bg-dark-surface-card border-t border-dark-outline-variant pt-2 pb-[calc(8px+env(safe-area-inset-bottom))]"
    >
      {items.map(({ label, to, icon: Icon }) => (
        <NavLink
          key={to}
          to={to}
          end={to === '/'}
          className={({ isActive }) =>
            `flex flex-col items-center justify-center gap-1 py-2 text-[11px] ${
              isActive ? 'text-dark-accent' : 'text-dark-on-surface-variant'
            }`
          }
        >
          <Icon className="w-5 h-5" aria-hidden="true" />
          <span>{label}</span>
        </NavLink>
      ))}
    </nav>
  )
}
