import { isSupabaseConfigured, supabase } from '../lib/supabaseClient.js'

export const EXPENSE_CATEGORIES = [
  'stays',
  'transport',
  'food',
  'activities',
  'miscellaneous',
]

const EXPENSE_COLUMNS =
  'id, trip_id, user_id, category, description, amount, expense_date, created_at, updated_at'

async function requireAuthenticatedUser() {
  if (!isSupabaseConfigured || !supabase) {
    return {
      user: null,
      error: new Error(
        'Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.',
      ),
    }
  }

  const { data, error } = await supabase.auth.getUser()
  if (error || !data?.user) {
    return {
      user: null,
      error:
        error || new Error('You must be signed in to manage trip expenses.'),
    }
  }

  return { user: data.user, error: null }
}

function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }
  const parsed = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().startsWith(value)
}

function validateExpenseInput(expense = {}) {
  if (!expense || typeof expense !== 'object') {
    return { value: null, error: new Error('Expense details are required.') }
  }

  const category = String(expense.category || '')
    .trim()
    .toLowerCase()
  if (!EXPENSE_CATEGORIES.includes(category)) {
    return {
      value: null,
      error: new Error(
        `Category must be one of: ${EXPENSE_CATEGORIES.join(', ')}.`,
      ),
    }
  }

  const description = String(expense.description || '').trim()
  if (!description) {
    return {
      value: null,
      error: new Error('Expense description is required.'),
    }
  }

  const rawAmount = Number(expense.amount)
  const amount = Math.round(rawAmount * 100) / 100
  if (!Number.isFinite(rawAmount) || amount <= 0) {
    return {
      value: null,
      error: new Error('Expense amount must be a positive INR value.'),
    }
  }

  const expenseDate = String(
    expense.expense_date ?? expense.expenseDate ?? '',
  ).trim()
  if (!isValidIsoDate(expenseDate)) {
    return {
      value: null,
      error: new Error('A valid expense date (YYYY-MM-DD) is required.'),
    }
  }

  return {
    value: {
      category,
      description,
      amount,
      expense_date: expenseDate,
    },
    error: null,
  }
}

/**
 * Fetches all expenses for a saved trip owned by the authenticated user.
 */
export async function fetchTripExpenses(tripId) {
  const cleanTripId = String(tripId || '').trim()
  if (!cleanTripId) {
    return { data: [], error: new Error('A valid trip ID is required.') }
  }

  const { user, error: authError } = await requireAuthenticatedUser()
  if (authError) return { data: [], error: authError }

  const { data, error } = await supabase
    .from('expenses')
    .select(EXPENSE_COLUMNS)
    .eq('trip_id', cleanTripId)
    .eq('user_id', user.id)
    .order('expense_date', { ascending: false })
    .order('created_at', { ascending: false })

  return { data: data || [], error: error || null }
}

/**
 * Adds a validated expense to a saved trip owned by the authenticated user.
 */
export async function addExpense(tripId, expense) {
  const cleanTripId = String(tripId || '').trim()
  if (!cleanTripId) {
    return { data: null, error: new Error('A valid trip ID is required.') }
  }

  const { value, error: validationError } = validateExpenseInput(expense)
  if (validationError) return { data: null, error: validationError }

  const { user, error: authError } = await requireAuthenticatedUser()
  if (authError) return { data: null, error: authError }

  const { data, error } = await supabase
    .from('expenses')
    .insert({
      trip_id: cleanTripId,
      user_id: user.id,
      ...value,
    })
    .select(EXPENSE_COLUMNS)
    .single()

  return { data: data || null, error: error || null }
}

/**
 * Updates an existing expense owned by the authenticated user for the given trip.
 */
export async function updateExpense(tripId, expenseId, expense) {
  const cleanTripId = String(tripId || '').trim()
  const cleanExpenseId = String(expenseId || '').trim()
  if (!cleanTripId || !cleanExpenseId) {
    return {
      data: null,
      error: new Error('Valid trip and expense IDs are required.'),
    }
  }

  const { value, error: validationError } = validateExpenseInput(expense)
  if (validationError) return { data: null, error: validationError }

  const { user, error: authError } = await requireAuthenticatedUser()
  if (authError) return { data: null, error: authError }

  const { data, error } = await supabase
    .from('expenses')
    .update(value)
    .eq('id', cleanExpenseId)
    .eq('trip_id', cleanTripId)
    .eq('user_id', user.id)
    .select(EXPENSE_COLUMNS)
    .single()

  return { data: data || null, error: error || null }
}

/**
 * Deletes an expense owned by the authenticated user for the given trip.
 */
export async function deleteExpense(tripId, expenseId) {
  const cleanTripId = String(tripId || '').trim()
  const cleanExpenseId = String(expenseId || '').trim()
  if (!cleanTripId || !cleanExpenseId) {
    return { error: new Error('Valid trip and expense IDs are required.') }
  }

  const { user, error: authError } = await requireAuthenticatedUser()
  if (authError) return { error: authError }

  const { error } = await supabase
    .from('expenses')
    .delete()
    .eq('id', cleanExpenseId)
    .eq('trip_id', cleanTripId)
    .eq('user_id', user.id)

  return { error: error || null }
}
