import { Suspense, lazy } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { Loader2 } from 'lucide-react'
import { AuthProvider } from './context/AuthContext'
import { ProtectedRoute } from './components/auth/ProtectedRoute'
import { ScrollManager } from './components/layout/ScrollManager'
import { HomePage } from './pages/HomePage'

const ExploreDestinationsPage = lazy(() =>
  import('./pages/ExploreDestinationsPage').then((m) => ({
    default: m.ExploreDestinationsPage,
  })),
)
const DestinationDetailsPage = lazy(() =>
  import('./pages/DestinationDetailsPage').then((m) => ({
    default: m.DestinationDetailsPage,
  })),
)
const AiTripPlannerPage = lazy(() =>
  import('./pages/AiTripPlannerPage').then((m) => ({
    default: m.AiTripPlannerPage,
  })),
)
const GeneratedItineraryPage = lazy(() =>
  import('./pages/GeneratedItineraryPage').then((m) => ({
    default: m.GeneratedItineraryPage,
  })),
)
const MyTripsPage = lazy(() =>
  import('./pages/MyTripsPage').then((m) => ({
    default: m.MyTripsPage,
  })),
)
const SmartBudgetPage = lazy(() =>
  import('./pages/SmartBudgetPage').then((m) => ({
    default: m.SmartBudgetPage,
  })),
)
const ConciergePage = lazy(() =>
  import('./pages/ConciergePage').then((m) => ({
    default: m.ConciergePage,
  })),
)
const ProfilePage = lazy(() =>
  import('./pages/ProfilePage').then((m) => ({
    default: m.ProfilePage,
  })),
)
const AuthPage = lazy(() =>
  import('./pages/AuthPage').then((m) => ({
    default: m.AuthPage,
  })),
)
const PrivacyPolicyPage = lazy(() =>
  import('./pages/PrivacyPolicyPage').then((m) => ({
    default: m.PrivacyPolicyPage,
  })),
)
const TermsOfServicePage = lazy(() =>
  import('./pages/TermsOfServicePage').then((m) => ({
    default: m.TermsOfServicePage,
  })),
)

function RouteLoadingFallback() {
  return (
    <div className="min-h-screen bg-dark-surface text-dark-on-surface flex items-center justify-center p-6">
      <div className="inline-flex items-center gap-3 px-4 py-2.5 rounded-full bg-dark-surface-card border border-dark-outline-variant">
        <Loader2 className="w-4 h-4 animate-spin text-dark-accent" aria-hidden="true" />
        <span className="font-body text-body-sm text-dark-on-surface-variant">
          Loading view…
        </span>
      </div>
    </div>
  )
}

export function App() {
  return (
    <AuthProvider>
      <ScrollManager />
      <Suspense fallback={<RouteLoadingFallback />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/workspace" element={<HomePage section="workspace" />} />
          <Route path="/how-it-works" element={<HomePage section="how-it-works" />} />
          <Route path="/explore" element={<ExploreDestinationsPage />} />
          <Route
            path="/explore/:destinationSlug"
            element={<DestinationDetailsPage />}
          />
          <Route path="/planner" element={<AiTripPlannerPage />} />
          <Route path="/itinerary" element={<GeneratedItineraryPage />} />
          <Route
            path="/my-trips"
            element={
              <ProtectedRoute>
                <MyTripsPage />
              </ProtectedRoute>
            }
          />
          <Route path="/budget" element={<SmartBudgetPage />} />
          <Route path="/concierge" element={<ConciergePage />} />
          <Route
            path="/profile"
            element={
              <ProtectedRoute>
                <ProfilePage />
              </ProtectedRoute>
            }
          />
          <Route path="/auth" element={<AuthPage />} />
          <Route path="/privacy-policy" element={<PrivacyPolicyPage />} />
          <Route path="/terms" element={<TermsOfServicePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
    </AuthProvider>
  )
}

export default App

