import { useEffect, useLayoutEffect, useRef } from 'react'
import { useLocation, useNavigationType } from 'react-router-dom'

/**
 * Centralized route scroll manager:
 * - Scrolls to top immediately on PUSH / REPLACE route transitions (unless targeting a hash).
 * - Restores recorded scroll position on browser Back / Forward (POP) navigation.
 */
export function ScrollManager() {
  const location = useLocation()
  const navigationType = useNavigationType()
  const scrollPositionsRef = useRef(new Map())

  // Continuously record scroll position for the active history entry
  useEffect(() => {
    const key = location.key || 'default'
    const positions = scrollPositionsRef.current

    const recordScroll = () => {
      positions.set(key, window.scrollY)
    }

    window.addEventListener('scroll', recordScroll, { passive: true })
    return () => {
      positions.set(key, window.scrollY)
      window.removeEventListener('scroll', recordScroll)
    }
  }, [location.key])

  useLayoutEffect(() => {
    if (navigationType === 'POP') {
      const savedY = scrollPositionsRef.current.get(location.key)
      if (typeof savedY === 'number') {
        window.scrollTo({ top: savedY, left: 0, behavior: 'instant' })
      }
      return
    }

    if (location.hash) {
      const target = document.querySelector(location.hash)
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' })
        return
      }
    }

    window.scrollTo({ top: 0, left: 0, behavior: 'instant' })
    document.documentElement.scrollTop = 0
    document.body.scrollTop = 0
  }, [location.pathname, location.hash, location.key, navigationType])

  return null
}
