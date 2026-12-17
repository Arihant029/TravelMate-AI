import { Navigate, useLocation } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'

/**
 * Reusable route guard for upcoming authenticated pages (e.g. My Trips, Profile).
 * Preserves the attempted path in `location.state.from` so sign-in can return there.
 */
export function ProtectedRoute({ children }) {
  const { isAuthenticated, loading } = useAuth()
  const location = useLocation()

  if (loading) {
    return (
      <div className="min-h-screen bg-dark-surface text-dark-on-surface flex items-center justify-center gap-3 p-6">
        <Loader2 className="w-5 h-5 text-dark-accent animate-spin" aria-hidden="true" />
        <span className="font-body text-body-md text-dark-on-surface-variant">
          Checking session…
        </span>
      </div>
    )
  }

  if (!isAuthenticated) {
    return <Navigate to="/auth" replace state={{ from: location.pathname }} />
  }

  return children
}
