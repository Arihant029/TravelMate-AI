import { MobileNav } from './MobileNav'
import { Sidebar } from './Sidebar'

/**
 * Workspace layout used by inner application pages (Explore, Planner, My Trips, Budget, Profile).
 */
export function WorkspaceLayout({ children }) {
  return (
    <div className="min-h-screen pb-[calc(80px+env(safe-area-inset-bottom))] lg:pb-0 flex flex-col lg:flex-row bg-dark-surface text-dark-on-surface">
      <Sidebar />
      <main className="flex-1 min-w-0 px-4 sm:px-8 xl:px-10 py-7 lg:py-9">
        <div className="max-w-[1520px] mx-auto">{children}</div>
      </main>
    <MobileNav />
    </div>
  )
}

