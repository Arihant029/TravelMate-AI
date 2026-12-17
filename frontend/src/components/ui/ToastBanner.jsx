import { CheckCircle2, X } from 'lucide-react'

/**
 * Reusable inline status/toast banner matching the Stitch dark-accent-container style.
 */
export function ToastBanner({ message, onDismiss, className = '' }) {
  if (!message) return null

  return (
    <div
      role="status"
      className={`inline-flex items-center justify-between gap-3 px-4 py-2 rounded-full bg-dark-accent-container border border-dark-accent/40 text-dark-accent ${className}`}
    >
      <div className="flex items-center gap-2 min-w-0">
        <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span className="font-body text-body-sm truncate">{message}</span>
      </div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss status message"
          className="text-dark-accent hover:text-dark-on-surface transition-colors shrink-0"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  )
}
