import { MobileNav } from './MobileNav'
import { Navbar } from './Navbar'
import { Footer } from './Footer'

/**
 * Marketing layout used by the Cinematic Dark Homepage.
 */
export function MarketingLayout({ onGetStarted, children }) {
  return (
    <div className="min-h-screen pb-[calc(80px+env(safe-area-inset-bottom))] lg:pb-0 flex flex-col bg-dark-surface text-dark-on-surface">
      <Navbar onGetStarted={onGetStarted} />
      <main id="top" className="flex-1">
        {children}
      </main>
      <Footer />
    <MobileNav />
    </div>
  )
}

