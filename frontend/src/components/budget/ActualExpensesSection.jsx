import { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  AlertCircle,
  Bookmark,
  Check,
  Loader2,
  LogIn,
  Pencil,
  Plus,
  Receipt,
  Trash2,
  X,
} from 'lucide-react'
import { ToastBanner } from '../ui/ToastBanner'
import {
  EXPENSE_CATEGORIES,
  addExpense,
  deleteExpense,
  fetchTripExpenses,
  updateExpense,
} from '../../services/expenseService'
import { formatINR, getTodayISO } from '../../utils/plannerHelpers'

const CATEGORY_LABELS = {
  stays: 'Stays',
  transport: 'Transport',
  food: 'Food & Dining',
  activities: 'Activities',
  miscellaneous: 'Miscellaneous',
}

function buildEmptyForm(defaultDate) {
  return {
    category: 'food',
    description: '',
    amount: '',
    expenseDate: defaultDate || getTodayISO(),
  }
}

export function ActualExpensesSection({
  isAuthenticated,
  savedTripId,
  targetBudget,
  defaultDate,
  onExpensesChange,
}) {
  const canTrack = Boolean(isAuthenticated && savedTripId)
  const [expenses, setExpenses] = useState([])
  const [loading, setLoading] = useState(canTrack)
  const [loadError, setLoadError] = useState('')
  const [actionError, setActionError] = useState('')
  const [form, setForm] = useState(() => buildEmptyForm(defaultDate))
  const [editingId, setEditingId] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [confirmDeleteId, setConfirmDeleteId] = useState('')
  const [deletingId, setDeletingId] = useState('')
  const [toast, setToast] = useState('')

  const refreshExpenses = useCallback(async () => {
    if (!canTrack) return
    const { data, error } = await fetchTripExpenses(savedTripId)
    if (error) {
      setLoadError(error.message || 'Unable to load actual expenses.')
    } else {
      const next = data || []
      setLoadError('')
      setExpenses(next)
      onExpensesChange?.(savedTripId, next)
    }
  }, [canTrack, savedTripId, onExpensesChange])

  useEffect(() => {
    if (!canTrack) return
    let cancelled = false
    fetchTripExpenses(savedTripId).then(({ data, error }) => {
      if (cancelled) return
      if (error) {
        setLoadError(error.message || 'Unable to load actual expenses.')
        setExpenses([])
        onExpensesChange?.(savedTripId, [])
      } else {
        const next = data || []
        setLoadError('')
        setExpenses(next)
        onExpensesChange?.(savedTripId, next)
      }
      setLoading(false)
    })
    return () => {
      cancelled = true
    }
  }, [canTrack, savedTripId, onExpensesChange])

  if (!isAuthenticated) {
    return (
      <section
        aria-label="Actual expenses"
        className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-dark-accent" aria-hidden="true" />
            <h2 className="font-headline text-title-lg text-dark-on-surface">
              Actual Expenses
            </h2>
          </div>
          <p className="font-body text-body-sm text-dark-on-surface-variant">
            Sign in to save trips and record actual INR expenses against your
            planned budget.
          </p>
        </div>
        <Link
          to="/auth"
          state={{ from: '/budget' }}
          className="self-start sm:self-auto px-4 py-2 rounded-full bg-dark-accent text-dark-on-accent hover:bg-dark-on-surface transition-colors inline-flex items-center gap-2 font-label text-label-md shrink-0"
        >
          <LogIn className="w-4 h-4" aria-hidden="true" />
          Sign In
        </Link>
      </section>
    )
  }

  if (!savedTripId) {
    return (
      <section
        aria-label="Actual expenses"
        className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
      >
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-dark-accent" aria-hidden="true" />
            <h2 className="font-headline text-title-lg text-dark-on-surface">
              Actual Expenses
            </h2>
          </div>
          <p className="font-body text-body-sm text-dark-on-surface-variant">
            Save this trip first to log and track actual expenses in your
            account.
          </p>
        </div>
        <Link
          to="/itinerary"
          className="self-start sm:self-auto px-4 py-2 rounded-full bg-dark-accent text-dark-on-accent hover:bg-dark-on-surface transition-colors inline-flex items-center gap-2 font-label text-label-md shrink-0"
        >
          <Bookmark className="w-4 h-4" aria-hidden="true" />
          Save Trip on Itinerary
        </Link>
      </section>
    )
  }

  const totalActual = expenses.reduce(
    (sum, item) => sum + Math.max(0, Number(item.amount) || 0),
    0,
  )
  const actualDiff = totalActual - targetBudget
  const isActualWithin = actualDiff <= 0

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (submitting) return

    const trimmedDesc = form.description.trim()
    const parsedAmount = Number(form.amount)
    if (!trimmedDesc) {
      setActionError('Please enter an expense description.')
      return
    }
    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setActionError('Please enter a positive INR amount.')
      return
    }
    if (!form.expenseDate) {
      setActionError('Please select an expense date.')
      return
    }

    setSubmitting(true)
    setActionError('')
    setToast('')

    const payload = {
      category: form.category,
      description: trimmedDesc,
      amount: parsedAmount,
      expense_date: form.expenseDate,
    }

    const res = editingId
      ? await updateExpense(savedTripId, editingId, payload)
      : await addExpense(savedTripId, payload)

    if (res.error) {
      setActionError(res.error.message || 'Unable to save expense.')
    } else {
      await refreshExpenses()
      setToast(editingId ? 'Expense updated.' : 'Expense added.')
      setEditingId('')
      setForm(buildEmptyForm(defaultDate))
    }
    setSubmitting(false)
  }

  const handleStartEdit = (expense) => {
    setActionError('')
    setConfirmDeleteId('')
    setEditingId(expense.id)
    setForm({
      category: expense.category || 'food',
      description: expense.description || '',
      amount: String(expense.amount ?? ''),
      expenseDate: expense.expense_date || defaultDate || getTodayISO(),
    })
  }

  const handleCancelEdit = () => {
    setEditingId('')
    setActionError('')
    setForm(buildEmptyForm(defaultDate))
  }

  const handleConfirmDelete = async (expenseId) => {
    if (!expenseId || deletingId) return
    setDeletingId(expenseId)
    setActionError('')

    const { error } = await deleteExpense(savedTripId, expenseId)
    if (error) {
      setActionError(error.message || 'Unable to delete expense.')
    } else {
      if (editingId === expenseId) {
        setEditingId('')
        setForm(buildEmptyForm(defaultDate))
      }
      setConfirmDeleteId('')
      await refreshExpenses()
      setToast('Expense deleted.')
    }
    setDeletingId('')
  }

  return (
    <section
      aria-label="Actual expenses"
      className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-5 space-y-5"
    >
      {toast && <ToastBanner message={toast} onClose={() => setToast('')} />}

      {/* Header & Actual Totals */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-dark-outline-variant">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Receipt className="w-4 h-4 text-dark-accent" aria-hidden="true" />
            <h2 className="font-headline text-title-lg text-dark-on-surface">
              Actual Expenses
            </h2>
          </div>
          <p className="font-body text-body-sm text-dark-on-surface-variant">
            Log real INR spending for this saved trip and compare against your{' '}
            {formatINR(targetBudget)} target.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="px-3.5 py-2 rounded-md bg-dark-surface border border-dark-outline-variant">
            <span className="block font-mono text-[11px] uppercase text-dark-on-surface-variant">
              Total Actual Spend
            </span>
            <span className="font-mono text-title-md text-dark-on-surface tabular-nums">
              {formatINR(totalActual)}
            </span>
          </div>

          <div className="px-3.5 py-2 rounded-md bg-dark-surface border border-dark-outline-variant">
            <span className="block font-mono text-[11px] uppercase text-dark-on-surface-variant">
              Remaining Actual Budget
            </span>
            <span
              className={`font-mono text-title-md tabular-nums ${
                isActualWithin ? 'text-dark-accent' : 'text-dark-warning'
              }`}
            >
              {actualDiff === 0
                ? 'Exactly on budget'
                : actualDiff < 0
                  ? `${formatINR(Math.abs(actualDiff))} left`
                  : `${formatINR(actualDiff)} over`}
            </span>
          </div>
        </div>
      </div>

      {/* Add / Edit Form */}
      <form onSubmit={handleSubmit} noValidate className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3 items-end">
          <div className="lg:col-span-2 space-y-1">
            <label
              htmlFor="expense-category"
              className="block font-label text-label-sm text-dark-on-surface-variant"
            >
              Category
            </label>
            <select
              id="expense-category"
              value={form.category}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, category: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-md bg-dark-surface border border-dark-outline-variant text-dark-on-surface focus:outline-none focus:border-dark-accent font-body text-body-sm"
            >
              {EXPENSE_CATEGORIES.map((cat) => (
                <option key={cat} value={cat}>
                  {CATEGORY_LABELS[cat] || cat}
                </option>
              ))}
            </select>
          </div>

          <div className="lg:col-span-4 space-y-1">
            <label
              htmlFor="expense-description"
              className="block font-label text-label-sm text-dark-on-surface-variant"
            >
              Description
            </label>
            <input
              id="expense-description"
              type="text"
              value={form.description}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, description: e.target.value }))
              }
              placeholder="e.g., Airport cab, Sea-facing room"
              className="w-full px-3 py-2 rounded-md bg-dark-surface border border-dark-outline-variant text-dark-on-surface placeholder:text-dark-on-surface-variant/60 focus:outline-none focus:border-dark-accent font-body text-body-sm"
            />
          </div>

          <div className="lg:col-span-2 space-y-1">
            <label
              htmlFor="expense-amount"
              className="block font-label text-label-sm text-dark-on-surface-variant"
            >
              Amount (INR)
            </label>
            <input
              id="expense-amount"
              type="number"
              min="1"
              step="any"
              value={form.amount}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, amount: e.target.value }))
              }
              placeholder="1500"
              className="w-full px-3 py-2 rounded-md bg-dark-surface border border-dark-outline-variant text-dark-on-surface placeholder:text-dark-on-surface-variant/60 focus:outline-none focus:border-dark-accent font-mono text-body-sm"
            />
          </div>

          <div className="lg:col-span-2 space-y-1">
            <label
              htmlFor="expense-date"
              className="block font-label text-label-sm text-dark-on-surface-variant"
            >
              Date
            </label>
            <input
              id="expense-date"
              type="date"
              value={form.expenseDate}
              onChange={(e) =>
                setForm((prev) => ({ ...prev, expenseDate: e.target.value }))
              }
              className="w-full px-3 py-2 rounded-md bg-dark-surface border border-dark-outline-variant text-dark-on-surface focus:outline-none focus:border-dark-accent font-mono text-body-sm"
            />
          </div>

          <div className="lg:col-span-2 flex items-center gap-2">
            <button
              type="submit"
              disabled={submitting}
              className="flex-1 px-4 py-2 rounded-full bg-dark-accent text-dark-on-accent hover:bg-dark-on-surface disabled:opacity-60 transition-colors inline-flex items-center justify-center gap-1.5 font-label text-label-md"
            >
              {submitting ? (
                <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              ) : editingId ? (
                <Check className="w-4 h-4" aria-hidden="true" />
              ) : (
                <Plus className="w-4 h-4" aria-hidden="true" />
              )}
              {editingId ? 'Update' : 'Add'}
            </button>
            {editingId && (
              <button
                type="button"
                onClick={handleCancelEdit}
                aria-label="Cancel editing expense"
                className="p-2 rounded-full bg-dark-surface border border-dark-outline-variant text-dark-on-surface-variant hover:text-dark-on-surface transition-colors"
              >
                <X className="w-4 h-4" aria-hidden="true" />
              </button>
            )}
          </div>
        </div>

        {(actionError || loadError) && (
          <div
            role="alert"
            className="p-3 rounded-md bg-dark-warning-container/80 border border-dark-warning/40 flex items-center justify-between gap-3"
          >
            <div className="flex items-center gap-2 text-dark-warning">
              <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span className="font-body text-body-sm text-dark-on-surface">
                {actionError || loadError}
              </span>
            </div>
            {loadError && (
              <button
                type="button"
                onClick={() => {
                  setLoading(true)
                  refreshExpenses().finally(() => setLoading(false))
                }}
                className="px-3 py-1 rounded-full bg-dark-accent text-dark-on-accent font-label text-label-sm shrink-0"
              >
                Retry
              </button>
            )}
          </div>
        )}
      </form>

      {/* Expense History */}
      {loading ? (
        <div className="space-y-2">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-14 rounded-md bg-dark-surface border border-dark-outline-variant animate-pulse"
            />
          ))}
        </div>
      ) : expenses.length === 0 ? (
        <div className="p-6 rounded-md bg-dark-surface border border-dark-outline-variant text-center">
          <p className="font-body text-body-sm text-dark-on-surface-variant">
            No actual expenses logged yet. Add your first expense above to track
            real spend.
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {expenses.map((expense) => {
            const isConfirming = confirmDeleteId === expense.id
            const isDeleting = deletingId === expense.id
            return (
              <div
                key={expense.id}
                className="p-3 rounded-md bg-dark-surface border border-dark-outline-variant flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                  <span className="font-mono text-label-sm px-2.5 py-0.5 rounded-full bg-dark-accent-container/60 border border-dark-accent/30 text-dark-accent shrink-0">
                    {CATEGORY_LABELS[expense.category] || expense.category}
                  </span>
                  <span className="font-label text-label-md text-dark-on-surface truncate">
                    {expense.description}
                  </span>
                  <span className="font-mono text-body-sm text-dark-on-surface-variant">
                    · {expense.expense_date}
                  </span>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-3 shrink-0">
                  <span className="font-mono text-label-md text-dark-on-surface tabular-nums">
                    {formatINR(expense.amount)}
                  </span>

                  {isConfirming ? (
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => handleConfirmDelete(expense.id)}
                        className="px-2.5 py-1 rounded-full bg-dark-warning-container border border-dark-warning/50 text-dark-warning hover:bg-dark-warning hover:text-dark-on-accent font-label text-label-sm inline-flex items-center gap-1"
                      >
                        {isDeleting && (
                          <Loader2 className="w-3 h-3 animate-spin" aria-hidden="true" />
                        )}
                        Confirm
                      </button>
                      <button
                        type="button"
                        disabled={isDeleting}
                        onClick={() => setConfirmDeleteId('')}
                        className="px-2.5 py-1 rounded-full bg-dark-surface-card border border-dark-outline-variant text-dark-on-surface-variant hover:text-dark-on-surface font-label text-label-sm"
                      >
                        Cancel
                      </button>
                    </div>
                  ) : (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleStartEdit(expense)}
                        aria-label={`Edit ${expense.description}`}
                        className="p-1.5 rounded-full text-dark-on-surface-variant hover:text-dark-accent hover:bg-dark-surface-card transition-colors"
                      >
                        <Pencil className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(expense.id)}
                        aria-label={`Delete ${expense.description}`}
                        className="p-1.5 rounded-full text-dark-on-surface-variant hover:text-dark-warning hover:bg-dark-surface-card transition-colors"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </section>
  )
}
