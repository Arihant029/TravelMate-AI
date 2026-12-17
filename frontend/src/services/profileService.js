import { isSupabaseConfigured, supabase } from '../lib/supabaseClient'

const PROFILE_COLUMNS =
  'user_id, full_name, home_city, preferred_budget, travel_style, travel_pace, interests, preferred_accommodation, preferred_transport, created_at, updated_at'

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
      error: error || new Error('You must be signed in to access your profile.'),
    }
  }

  return { user: data.user, error: null }
}

/**
 * Fetches the authenticated user's profile.
 * Returns { data: null, error: null } gracefully when no profile row exists yet.
 */
export async function fetchProfile() {
  const { user, error: authError } = await requireAuthenticatedUser()
  if (authError) return { data: null, error: authError }

  const { data, error } = await supabase
    .from('profiles')
    .select(PROFILE_COLUMNS)
    .eq('user_id', user.id)
    .maybeSingle()

  return { data: data || null, error: error || null }
}

/**
 * Creates or updates the authenticated user's travel profile.
 */
export async function upsertProfile(profile = {}) {
  const { user, error: authError } = await requireAuthenticatedUser()
  if (authError) return { data: null, error: authError }

  const rawBudget = Number(profile.preferred_budget ?? profile.preferredBudget ?? 25000)
  const preferredBudget = Number.isFinite(rawBudget)
    ? Math.max(0, Math.round(rawBudget))
    : 0

  const rawInterests = Array.isArray(profile.interests) ? profile.interests : []
  const interests = rawInterests
    .map((item) => String(item || '').trim())
    .filter(Boolean)

  const payload = {
    user_id: user.id,
    full_name: String(profile.full_name ?? profile.fullName ?? '').trim(),
    home_city: String(profile.home_city ?? profile.homeCity ?? '').trim(),
    preferred_budget: preferredBudget,
    travel_style: String(profile.travel_style ?? profile.travelStyle ?? '').trim(),
    travel_pace: String(profile.travel_pace ?? profile.travelPace ?? '').trim(),
    interests,
    preferred_accommodation: String(
      profile.preferred_accommodation ?? profile.preferredAccommodation ?? '',
    ).trim(),
    preferred_transport: String(
      profile.preferred_transport ?? profile.preferredTransport ?? '',
    ).trim(),
  }

  const { data, error } = await supabase
    .from('profiles')
    .upsert(payload, { onConflict: 'user_id' })
    .select(PROFILE_COLUMNS)
    .single()

  return { data: data || null, error: error || null }
}
