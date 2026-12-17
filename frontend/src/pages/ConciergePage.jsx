import { useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  ArrowRight,
  Check,
  CheckCircle2,
  Loader2,
  MapPin,
  MessageSquareText,
  RefreshCw,
  Send,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react'
import { WorkspaceLayout } from '../components/layout/WorkspaceLayout'
import { useAuth } from '../hooks/useAuth'
import { useDestinationIntelligence } from '../hooks/useDestinationIntelligence'
import { sendConciergeMessage } from '../services/conciergeService'
import { fetchTripExpenses } from '../services/expenseService'
import { fetchProfile } from '../services/profileService'
import { updateSavedTripItinerary } from '../services/tripStorageService'
import {
  applyItineraryProposal,
  buildActiveTripKey,
  buildConciergePayloadContext,
  computeProposalCostImpact,
  findDuplicateAttractionSlots,
  validateProposalForActiveTrip,
} from '../utils/conciergeContext'
import { formatActivityTimeWindow, formatDateRangeLabel, formatINR } from '../utils/plannerHelpers'
import { SafeMarkdownMessage } from '../components/concierge/SafeMarkdownMessage'
import {
  loadPlannerSessionForUser,
  savePlannerSession,
} from '../utils/tripStorage'

const CHAT_STORAGE_PREFIX = 'travelmate_concierge_chat_v1:'
const MAX_STORED_MESSAGES = 20
const MAX_HISTORY_SENT = 8

const SUGGESTED_QUESTIONS = [
  'Best time to visit Goa for beaches and heritage?',
  'How can I stretch a ₹20,000 4-day Kerala trip?',
  'Train vs flight tips for budget travel in India',
  'What should I pack for a 5-day Himachal trip?',
]

function loadAccountChat(accountKey) {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return []
    const raw = window.sessionStorage.getItem(`${CHAT_STORAGE_PREFIX}${accountKey}`)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function saveAccountChat(accountKey, messages) {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return
    window.sessionStorage.setItem(
      `${CHAT_STORAGE_PREFIX}${accountKey}`,
      JSON.stringify(messages.slice(-MAX_STORED_MESSAGES)),
    )
  } catch {
    // Ignore storage errors
  }
}

function clearAccountChat(accountKey) {
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return
    window.sessionStorage.removeItem(`${CHAT_STORAGE_PREFIX}${accountKey}`)
  } catch {
    // Ignore storage errors
  }
}

function ConciergeWorkspace({ accountKey, isAuthenticated }) {
  const activeUserId = accountKey === 'guest' ? '' : accountKey
  const [activeSession, setActiveSession] = useState(() =>
    loadPlannerSessionForUser(activeUserId),
  )
  const hasActiveItinerary = Boolean(
    activeSession?.generatedResult?.itinerary && activeSession?.form,
  )
  const activeSavedTripId = activeSession?.savedTripId || ''
  const activeTripKey = buildActiveTripKey(activeSession)
  const activeDestination =
    activeSession?.generatedResult?.request?.destination ||
    activeSession?.form?.destination ||
    ''

  const [messages, setMessages] = useState(() => loadAccountChat(accountKey))
  const [input, setInput] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [applyingMessageId, setApplyingMessageId] = useState('')
  const [confirmedDuplicateIds, setConfirmedDuplicateIds] = useState({})
  const [errorMsg, setErrorMsg] = useState('')
  const [failedPrompt, setFailedPrompt] = useState('')
  const [includeTripContext, setIncludeTripContext] = useState(hasActiveItinerary)
  const [profile, setProfile] = useState(null)
  const [actualExpenses, setActualExpenses] = useState([])

  const intel = useDestinationIntelligence(
    includeTripContext && hasActiveItinerary ? activeDestination : '',
  )

  const isSendingRef = useRef(false)
  const isApplyingRef = useRef(false)
  const abortRef = useRef(null)
  const requestSeqRef = useRef(0)
  const appliedProposalIdsRef = useRef(new Set())
  const messagesEndRef = useRef(null)
  const chatAreaRef = useRef(null)

  useEffect(() => {
    if (!isAuthenticated) return
    let cancelled = false
    fetchProfile().then(({ data, error }) => {
      if (!cancelled && !error && data) {
        setProfile(data)
      }
    })
    return () => {
      cancelled = true
    }
  }, [isAuthenticated, accountKey])

  useEffect(() => {
    if (!isAuthenticated || !activeSavedTripId) return
    let cancelled = false
    fetchTripExpenses(activeSavedTripId).then(({ data, error }) => {
      if (!cancelled && !error && Array.isArray(data)) {
        setActualExpenses(data)
      }
    })
    return () => {
      cancelled = true
    }
  }, [isAuthenticated, activeSavedTripId])

  const contextPayload = useMemo(
    () =>
      buildConciergePayloadContext({
        session: includeTripContext ? activeSession : null,
        profile,
        actualExpenses: includeTripContext ? actualExpenses : [],
        intel: includeTripContext ? intel : null,
      }),
    [includeTripContext, activeSession, profile, actualExpenses, intel],
  )

  useEffect(() => {
    saveAccountChat(accountKey, messages)
  }, [accountKey, messages])

  useEffect(() => {
    const area = chatAreaRef.current
    if (area) area.scrollTo({ top: area.scrollHeight, behavior: 'smooth' })
  }, [messages, isSending])

  useEffect(() => {
    return () => {
      abortRef.current?.abort()
    }
  }, [])

  const submitMessage = async (rawText, { appendUser = true } = {}) => {
    const trimmed = String(rawText || '').trim()
    if (!trimmed || isSendingRef.current) return

    const historySnapshot = messages
      .slice(-MAX_HISTORY_SENT)
      .map((m) => ({ role: m.role, content: m.content }))

    if (appendUser) {
      const userEntry = {
        id: `u-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        role: 'user',
        content: trimmed,
      }
      setMessages((prev) => [...prev, userEntry].slice(-MAX_STORED_MESSAGES))
      setInput('')
    }

    isSendingRef.current = true
    setIsSending(true)
    setErrorMsg('')
    setFailedPrompt('')

    abortRef.current?.abort()
    const controller = new AbortController()
    abortRef.current = controller
    const seq = ++requestSeqRef.current

    try {
      const res = await sendConciergeMessage(
        {
          message: trimmed,
          history: historySnapshot,
          ...(includeTripContext && hasActiveItinerary
            ? {
                itineraryContext: contextPayload.itineraryContext,
                budgetSummary: contextPayload.budgetSummary,
              }
            : {}),
          ...(includeTripContext && contextPayload.preferences
            ? { preferences: contextPayload.preferences }
            : {}),
        },
        { signal: controller.signal },
      )

      if (seq !== requestSeqRef.current) return

      const validatedProposal = validateProposalForActiveTrip(res.proposal, {
        session: activeSession,
        accountKey,
        expectedAccountKey: accountKey,
      })

      const aiEntry = {
        id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        role: 'assistant',
        content: res.reply,
        ...(validatedProposal
          ? {
              proposal: {
                ...validatedProposal,
                tripKey: activeTripKey,
                accountKey,
                status: 'pending',
              },
            }
          : {}),
      }
      setMessages((prev) => [...prev, aiEntry].slice(-MAX_STORED_MESSAGES))
    } catch (err) {
      if (err?.name === 'AbortError' || seq !== requestSeqRef.current) return
      setErrorMsg(
        err?.message || 'Unable to reach AI Concierge right now. Please retry.',
      )
      setFailedPrompt(trimmed)
    } finally {
      if (seq === requestSeqRef.current) {
        isSendingRef.current = false
        setIsSending(false)
      }
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      submitMessage(input)
    }
  }

  const handleApplyProposal = async (messageId, proposal) => {
    if (!proposal || proposal.status === 'applied' || isApplyingRef.current) return

    const latestSession = loadPlannerSessionForUser(activeUserId) || activeSession
    const isSavedTrip = Boolean(latestSession?.savedTripId)

    if (isSavedTrip && !isAuthenticated) {
      setErrorMsg('Sign in to apply changes to a saved trip.')
      return
    }

    const outcome = applyItineraryProposal({
      session: latestSession,
      proposal,
      accountKey,
      expectedAccountKey: proposal.accountKey || accountKey,
      appliedProposalIds: appliedProposalIdsRef.current,
      allowSavedTrip: isSavedTrip && isAuthenticated,
      confirmDuplicateAttraction: Boolean(confirmedDuplicateIds[messageId]),
    })

    if (!outcome.applied) {
      setErrorMsg(
        outcome.reason === 'DUPLICATE_ATTRACTION_CONFIRMATION_REQUIRED'
          ? 'Please confirm adding a duplicate attraction before applying this proposal.'
          : 'This proposal is no longer valid for the active itinerary.',
      )
      return
    }

    let nextSessionToStore = outcome.updatedSession

    if (isSavedTrip) {
      isApplyingRef.current = true
      setApplyingMessageId(messageId)
      setErrorMsg('')

      try {
        const { data, error } = await updateSavedTripItinerary(
          latestSession.savedTripId,
          {
            itinerary: outcome.updatedSession.generatedResult.itinerary,
            expectedUpdatedAt: latestSession.savedTripUpdatedAt || '',
          },
        )

        if (error || !data) {
          setErrorMsg(
            error?.message ||
              'Unable to save itinerary changes right now. Your original trip has been preserved.',
          )
          return
        }

        nextSessionToStore = {
          ...outcome.updatedSession,
          savedTripUpdatedAt:
            data.updated_at || latestSession.savedTripUpdatedAt || '',
        }
      } catch (err) {
        setErrorMsg(
          err?.message ||
            'Unable to save itinerary changes right now. Your original trip has been preserved.',
        )
        return
      } finally {
        isApplyingRef.current = false
        setApplyingMessageId('')
      }
    }

    appliedProposalIdsRef.current.add(proposal.proposalId)
    savePlannerSession(nextSessionToStore)
    setActiveSession(nextSessionToStore)
    setErrorMsg('')
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId && m.proposal
          ? {
              ...m,
              proposal: {
                ...m.proposal,
                status: 'applied',
                persistedToCloud: isSavedTrip,
                costUpdated: outcome.costUpdated,
              },
            }
          : m,
      ),
    )
  }

  const handleRejectProposal = (messageId) => {
    setMessages((prev) =>
      prev.map((m) =>
        m.id === messageId && m.proposal
          ? { ...m, proposal: { ...m.proposal, status: 'rejected' } }
          : m,
      ),
    )
  }

  const handleClear = () => {
    abortRef.current?.abort()
    requestSeqRef.current += 1
    isSendingRef.current = false
    setIsSending(false)
    setMessages([])
    setErrorMsg('')
    setFailedPrompt('')
    clearAccountChat(accountKey)
  }

  return (
    <div className="max-w-4xl mx-auto flex flex-col gap-4 min-h-[460px] lg:h-[calc(100dvh-7rem)]">
      {/* Header */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-dark-outline-variant shrink-0">
        <div className="space-y-1">
          <div className="inline-flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-dark-accent" aria-hidden="true" />
            <span className="font-mono text-label-sm text-dark-accent uppercase">
              Gemini Travel Assistant · {isAuthenticated ? 'Signed In' : 'Guest Session'}
            </span>
          </div>
          <h1 className="font-display text-display-sm text-dark-on-surface">
            AI Travel Concierge
          </h1>
        </div>

        <button
          type="button"
          onClick={handleClear}
          disabled={messages.length === 0 && !errorMsg}
          className="self-start sm:self-auto px-3.5 py-2 rounded-full bg-dark-surface-card border border-dark-outline-variant hover:border-dark-accent disabled:opacity-50 text-dark-on-surface transition-colors inline-flex items-center gap-2 font-label text-label-sm"
        >
          <Trash2 className="w-4 h-4 text-dark-accent" aria-hidden="true" />
          Clear Conversation
        </button>
      </header>

      {/* Active Trip Context Indicator */}
      {hasActiveItinerary && (
        <div className="rounded-lg bg-dark-surface-card border border-dark-outline-variant px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 shrink-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 min-w-0">
            <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-dark-accent">
              <MapPin className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
              {activeDestination}
            </span>
            <span className="font-mono text-[11px] text-dark-on-surface-variant">
              {formatDateRangeLabel(
                activeSession.form.startDate,
                activeSession.form.endDate,
              )}{' '}
              · {activeSession.form.travellers}{' '}
              {activeSession.form.travellers === 1 ? 'adult' : 'adults'}
            </span>
            {contextPayload.budgetSummary && (
              <span className="font-mono text-[11px] text-dark-on-surface-variant">
                · Target {formatINR(contextPayload.budgetSummary.targetBudgetINR)}
                {actualExpenses.length > 0
                  ? ` (Actual ${formatINR(contextPayload.budgetSummary.actualSpentINR)})`
                  : ''}
              </span>
            )}
            {intel.status === 'ready' && intel.weather?.current?.temperature !== null && (
              <span className="font-mono text-[11px] text-dark-on-surface-variant">
                · {intel.weather.current.temperature}°C
              </span>
            )}
          </div>

          <button
            type="button"
            onClick={() => setIncludeTripContext((prev) => !prev)}
            className={`px-3 py-1 rounded-full border font-label text-label-sm transition-colors shrink-0 ${
              includeTripContext
                ? 'bg-dark-accent-container border-dark-accent/40 text-dark-accent'
                : 'bg-dark-surface border-dark-outline-variant text-dark-on-surface-variant hover:text-dark-on-surface'
            }`}
          >
            {includeTripContext ? 'Trip Context: On' : 'Trip Context: Off'}
          </button>
        </div>
      )}

      {/* Suggested Questions */}
      <div className="flex flex-wrap gap-2 shrink-0">
        {SUGGESTED_QUESTIONS.map((q) => (
          <button
            key={q}
            type="button"
            disabled={isSending}
            onClick={() => submitMessage(q)}
            className="px-3 py-1.5 rounded-full bg-dark-surface-card border border-dark-outline-variant hover:border-dark-accent text-dark-on-surface-variant hover:text-dark-on-surface disabled:opacity-50 transition-colors font-label text-label-sm text-left"
          >
            {q}
          </button>
        ))}
      </div>

      {/* Chat Messages Area */}
      <div
        ref={chatAreaRef}
        role="log"
        aria-live="polite"
        className="flex-1 min-h-[240px] max-h-[55dvh] lg:min-h-0 lg:max-h-none overflow-y-auto overscroll-contain [scrollbar-width:thin] rounded-lg bg-dark-surface-card border border-dark-outline-variant p-4 space-y-3"
      >
        {messages.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center max-w-md mx-auto gap-3 py-8">
            <div className="w-11 h-11 rounded-full bg-dark-accent-container/60 border border-dark-accent/35 flex items-center justify-center text-dark-accent">
              <MessageSquareText className="w-5 h-5" aria-hidden="true" />
            </div>
            <h2 className="font-display text-title-md text-dark-on-surface">
              Ask anything about destinations, budgets, or pacing
            </h2>
            <p className="font-body text-body-sm text-dark-on-surface-variant">
              Pick a suggested question above or type your own below. Press Enter
              to send, or Shift+Enter for a new line.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === 'user'
            return (
              <div
                key={msg.id}
                className={`flex ${isUser ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`min-w-0 max-w-[95%] sm:max-w-[75%] break-words rounded-lg px-3 sm:px-4 py-3 border ${
                    isUser
                      ? 'bg-dark-accent-container/60 border-dark-accent/40 text-dark-on-surface'
                      : 'bg-dark-surface border-dark-outline-variant text-dark-on-surface'
                  }`}
                >
                  <div className="flex items-center gap-1.5 mb-1">
                    {!isUser && (
                      <Sparkles
                        className="w-3.5 h-3.5 text-dark-accent"
                        aria-hidden="true"
                      />
                    )}
                    <span className="font-mono text-[11px] uppercase text-dark-on-surface-variant">
                      {isUser ? 'You' : 'TravelMate Concierge'}
                    </span>
                  </div>
                  {isUser ? (
                    <p className="font-body text-body-sm whitespace-pre-wrap break-words leading-relaxed">
                      {msg.content}
                    </p>
                  ) : (
                    <SafeMarkdownMessage content={msg.content} />
                  )}

                  {(() => {
                    const isApplied = msg.proposal?.status === 'applied'
                    if (isApplied && !isUser) {
                      return (
                        <div className="mt-3 pt-3 border-t border-dark-outline-variant flex flex-wrap items-center justify-between gap-2">
                          <span className="inline-flex items-center gap-1.5 font-label text-label-sm text-dark-accent">
                            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
                            {msg.proposal.persistedToCloud
                              ? `Applied & saved to your trip (Day ${msg.proposal.dayNumber} · ${msg.proposal.slot})`
                              : `Applied to local itinerary (Day ${msg.proposal.dayNumber} · ${msg.proposal.slot})`}
                          </span>
                          {hasActiveItinerary && msg.proposal.tripKey === activeTripKey && msg.proposal.accountKey === accountKey && <Link
                            to="/itinerary"
                            className="px-3 py-1 rounded-full bg-dark-accent text-dark-on-accent hover:bg-dark-on-surface transition-colors font-label text-label-sm inline-flex items-center gap-1"
                          >
                            View Updated Itinerary
                            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                          </Link>}
                        </div>
                      )
                    }

                    const visibleProposal = !isUser
                      ? validateProposalForActiveTrip(msg.proposal, {
                          session: activeSession,
                          accountKey,
                          expectedAccountKey: msg.proposal?.accountKey || accountKey,
                        })
                      : null
                    if (!visibleProposal) return null

                    const impact = computeProposalCostImpact(
                      visibleProposal,
                      activeSession,
                    )
                    const impactClass =
                      impact.direction === 'save'
                        ? 'bg-dark-accent-container/70 border-dark-accent/40 text-dark-accent'
                        : impact.direction === 'increase'
                          ? 'bg-dark-warning-container/70 border-dark-warning/40 text-dark-warning'
                          : 'bg-dark-surface-card border-dark-outline-variant text-dark-on-surface-variant'

                    const duplicateMatches = findDuplicateAttractionSlots(
                      visibleProposal,
                      activeSession,
                    )
                    const needsDuplicateConfirm = duplicateMatches.length > 0
                    const isDuplicateConfirmed = Boolean(
                      confirmedDuplicateIds[msg.id],
                    )
                    const isSavedTrip = Boolean(activeSavedTripId)
                    const isApplyingThis = applyingMessageId === msg.id
                    const disableApply =
                      isApplyingThis ||
                      (isSavedTrip && !isAuthenticated) ||
                      (needsDuplicateConfirm && !isDuplicateConfirmed)

                    return (
                      <div className="mt-3 pt-3 border-t border-dark-outline-variant space-y-2.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono text-[11px] uppercase text-dark-accent">
                            Proposal · Day {visibleProposal.dayNumber} ·{' '}
                            {visibleProposal.slot}
                          </span>
                          {impact.label && (
                            <span
                              className={`font-mono text-[11px] px-2 py-0.5 rounded-full border ${impactClass}`}
                            >
                              {impact.label}
                            </span>
                          )}
                        </div>

                        <div className="rounded-md bg-dark-surface-card border border-dark-outline-variant p-2.5 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5 font-label text-label-sm">
                            <span className="line-through text-dark-on-surface-variant">
                              {visibleProposal.originalActivity}
                            </span>
                            <ArrowRight
                              className="w-3.5 h-3.5 text-dark-accent shrink-0"
                              aria-hidden="true"
                            />
                            <span className="text-dark-accent">
                              {visibleProposal.replacement.attraction}
                            </span>
                            {visibleProposal.replacement.timeWindow && (
                              <span className="font-mono text-[11px] text-dark-on-surface-variant">
                                ({formatActivityTimeWindow(visibleProposal.replacement.timeWindow)})
                              </span>
                            )}
                          </div>
                          {visibleProposal.replacement.notes && (
                            <p className="font-body text-[12px] text-dark-on-surface-variant">
                              {visibleProposal.replacement.notes}
                            </p>
                          )}
                        </div>

                        <p className="font-body text-[12px] text-dark-on-surface-variant">
                          <span className="font-label text-dark-on-surface">
                            Reason:{' '}
                          </span>
                          {visibleProposal.reason}
                        </p>

                        {needsDuplicateConfirm && (
                          <div className="rounded-md bg-dark-warning-container/60 border border-dark-warning/40 p-2.5 space-y-1.5">
                            <p className="font-body text-[12px] text-dark-on-surface">
                              <span className="font-label text-dark-warning">
                                Duplicate notice:{' '}
                              </span>
                              {visibleProposal.replacement.attraction} is already
                              scheduled on{' '}
                              {duplicateMatches
                                .map((d) => `Day ${d.dayNumber} (${d.slot})`)
                                .join(', ')}
                              .
                            </p>
                            <label className="inline-flex items-center gap-2 cursor-pointer font-label text-label-sm text-dark-on-surface">
                              <input
                                type="checkbox"
                                checked={isDuplicateConfirmed}
                                onChange={(e) =>
                                  setConfirmedDuplicateIds((prev) => ({
                                    ...prev,
                                    [msg.id]: e.target.checked,
                                  }))
                                }
                                className="accent-dark-accent rounded"
                              />
                              Confirm replacing with duplicate attraction
                            </label>
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-2 pt-0.5">
                          <button
                            type="button"
                            disabled={disableApply}
                            onClick={() => handleApplyProposal(msg.id, visibleProposal)}
                            title={
                              isSavedTrip
                                ? 'Apply and save this replacement to your cloud trip'
                                : 'Apply this replacement to your active local itinerary'
                            }
                            className={`px-3 py-1.5 rounded-full border inline-flex items-center gap-1.5 font-label text-label-sm transition-colors ${
                              disableApply
                                ? 'bg-dark-accent/20 border-dark-accent/30 text-dark-accent/60 cursor-not-allowed'
                                : 'bg-dark-accent border-dark-accent text-dark-on-accent hover:bg-dark-on-surface'
                            }`}
                          >
                            {isApplyingThis ? (
                              <Loader2 className="w-3.5 h-3.5 animate-spin" aria-hidden="true" />
                            ) : (
                              <Check className="w-3.5 h-3.5" aria-hidden="true" />
                            )}
                            {isApplyingThis ? 'Saving…' : 'Apply Changes'}
                          </button>
                          <button
                            type="button"
                            disabled={isApplyingThis}
                            onClick={() => handleRejectProposal(msg.id)}
                            className="px-3 py-1.5 rounded-full bg-dark-surface-card border border-dark-outline-variant hover:border-dark-warning/60 text-dark-on-surface-variant hover:text-dark-warning disabled:opacity-50 transition-colors inline-flex items-center gap-1.5 font-label text-label-sm"
                          >
                            <X className="w-3.5 h-3.5" aria-hidden="true" />
                            Reject
                          </button>
                        </div>
                      </div>
                    )
                  })()}
                </div>
              </div>
            )
          })
        )}

        {isSending && (
          <div className="flex justify-start">
            <div className="rounded-lg px-4 py-3 bg-dark-surface border border-dark-outline-variant inline-flex items-center gap-2 text-dark-on-surface-variant">
              <Loader2 className="w-4 h-4 animate-spin text-dark-accent" aria-hidden="true" />
              <span className="font-body text-body-sm">
                Concierge is thinking…
              </span>
            </div>
          </div>
        )}

        <div ref={messagesEndRef} />
      </div>

      {/* Error & Retry Banner */}
      {errorMsg && (
        <div
          role="alert"
          className="p-3 rounded-lg bg-dark-warning-container/80 border border-dark-warning/40 flex flex-col sm:flex-row sm:items-center justify-between gap-2 shrink-0"
        >
          <div className="flex items-center gap-2 text-dark-warning">
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span className="font-body text-body-sm text-dark-on-surface">
              {errorMsg}
            </span>
          </div>
          {failedPrompt && (
            <button
              type="button"
              disabled={isSending}
              onClick={() => submitMessage(failedPrompt, { appendUser: false })}
              className="self-start sm:self-auto px-3.5 py-1.5 rounded-full bg-dark-accent text-dark-on-accent font-label text-label-sm inline-flex items-center gap-1.5 shrink-0"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              Retry
            </button>
          )}
        </div>
      )}

      {/* Composer */}
      <form
        onSubmit={(e) => {
          e.preventDefault()
          submitMessage(input)
        }}
        className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-2.5 flex items-end gap-2 shrink-0"
      >
        <textarea
          rows={2}
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder="Ask your travel question… (Enter to send, Shift+Enter for new line)"
          aria-label="Message AI Travel Concierge"
          className="flex-1 min-w-0 resize-none bg-transparent px-2 py-1.5 text-dark-on-surface placeholder:text-dark-on-surface-variant/60 focus:outline-none font-body text-body-md"
        />
        <button
          type="submit"
          disabled={isSending || !input.trim()}
          aria-label="Send message"
          className="px-4 py-2.5 rounded-full bg-dark-accent text-dark-on-accent hover:bg-dark-on-surface disabled:opacity-50 transition-colors inline-flex items-center gap-2 font-label text-label-md shrink-0"
        >
          {isSending ? (
            <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
          ) : (
            <Send className="w-4 h-4" aria-hidden="true" />
          )}
          Send
        </button>
      </form>
    </div>
  )
}

export function ConciergePage() {
  const { user, loading: authLoading, isAuthenticated } = useAuth()

  if (authLoading) {
    return (
      <WorkspaceLayout>
        <div className="py-12 flex items-center gap-3 text-dark-on-surface-variant">
          <Loader2 className="w-5 h-5 animate-spin text-dark-accent" aria-hidden="true" />
          <span className="font-body text-body-md">Loading AI Concierge…</span>
        </div>
      </WorkspaceLayout>
    )
  }

  const accountKey = user?.id || 'guest'

  return (
    <WorkspaceLayout>
      <ConciergeWorkspace
        key={accountKey}
        accountKey={accountKey}
        isAuthenticated={isAuthenticated}
      />
    </WorkspaceLayout>
  )
}


