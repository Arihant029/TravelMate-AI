import { isSupabaseConfigured, supabase } from '../lib/supabaseClient.js'

const TRIP_COLUMNS =
  'id, user_id, title, destination, start_date, end_date, budget, trip_inputs, itinerary, created_at, updated_at'

async function requireAuthenticatedUser(client = supabase) {
  if ((!isSupabaseConfigured && client === supabase) || !client) {
    return {
      user: null,
      error: new Error('Supabase is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY.'),
    }
  }

  const { data, error } = await client.auth.getUser()
  if (error || !data?.user) {
    return {
      user: null,
      error: error || new Error('You must be signed in to manage saved trips.'),
    }
  }

  return { user: data.user, error: null }
}

/**
 * Saves a generated trip to Supabase for the currently authenticated user.
 */
export async function saveTrip({
  title,
  destination,
  startDate,
  endDate,
  budget,
  tripInputs = {},
  itinerary = {},
}) {
  const { user, error: authError } = await requireAuthenticatedUser()
  if (authError) return { data: null, error: authError }

  const payload = {
    user_id: user.id,
    title: String(title || destination || 'Untitled Trip').trim(),
    destination: String(destination || '').trim(),
    start_date: startDate,
    end_date: endDate,
    budget: Math.max(0, Math.round(Number(budget) || 0)),
    trip_inputs: tripInputs ?? {},
    itinerary: itinerary ?? {},
  }

  const { data, error } = await supabase
    .from('trips')
    .insert(payload)
    .select(TRIP_COLUMNS)
    .single()

  return { data: data || null, error: error || null }
}

/**
 * Fetches all saved trips belonging to the currently authenticated user, newest first.
 */
export async function fetchUserTrips() {
  const { user, error: authError } = await requireAuthenticatedUser()
  if (authError) return { data: [], error: authError }

  const { data, error } = await supabase
    .from('trips')
    .select(TRIP_COLUMNS)
    .eq('user_id', user.id)
    .order('created_at', { ascending: false })

  return { data: data || [], error: error || null }
}

/**
 * Deletes a saved trip owned by the currently authenticated user.
 */
export async function deleteUserTrip(tripId) {
  if (!tripId) {
    return { error: new Error('A valid trip ID is required.') }
  }

  const { user, error: authError } = await requireAuthenticatedUser()
  if (authError) return { error: authError }

  const { error } = await supabase
    .from('trips')
    .delete()
    .eq('id', tripId)
    .eq('user_id', user.id)

  return { error: error || null }
}

/**
 * Atomically updates a saved trip's `itinerary` JSONB for the authenticated owner.
 * When `expectedUpdatedAt` is provided, rejects stale concurrent updates without
 * overwriting newer cloud state. Preserves target budget, trip_inputs, and expenses.
 */
export async function updateSavedTripItinerary(
  tripId,
  { itinerary, expectedUpdatedAt = '', client = supabase } = {},
) {
  const cleanTripId = String(tripId || '').trim()
  if (!cleanTripId) {
    return { data: null, error: new Error('A valid trip ID is required.'), code: 'INVALID_TRIP_ID' }
  }
  if (!itinerary || typeof itinerary !== 'object' || Array.isArray(itinerary)) {
    return { data: null, error: new Error('Valid itinerary data is required.'), code: 'INVALID_ITINERARY' }
  }

  const { user, error: authError } = await requireAuthenticatedUser(client)
  if (authError) {
    return { data: null, error: authError, code: 'AUTH_REQUIRED' }
  }

  let query = client
    .from('trips')
    .update({ itinerary })
    .eq('id', cleanTripId)
    .eq('user_id', user.id)

  if (expectedUpdatedAt) {
    query = query.eq('updated_at', expectedUpdatedAt)
  }

  const { data, error } = await query.select(TRIP_COLUMNS).maybeSingle()

  if (error) {
    return { data: null, error, code: 'DB_ERROR' }
  }

  if (!data) {
    return {
      data: null,
      error: new Error(
        'This saved trip was modified elsewhere or is unavailable. Refresh My Trips and reopen it before applying changes.',
      ),
      code: 'STALE_TRIP_VERSION',
    }
  }

  return { data, error: null, code: null }
}
