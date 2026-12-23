import { createClient } from '@supabase/supabase-js'

function readEnvVar(name) {
  if (typeof import.meta !== 'undefined' && import.meta.env?.[name]) {
    return String(import.meta.env[name]).trim()
  }
  if (typeof process !== 'undefined' && process.env?.[name]) {
    return String(process.env[name]).trim()
  }
  return ''
}

export function isValidSupabaseConfig(url, anonKey) {
  if (!url || !anonKey) return false
  if (url.includes('your-project-id') || anonKey.includes('your_supabase')) {
    return false
  }
  return url.startsWith('https://') || url.startsWith('http://')
}

export function createSupabaseClientFromEnv({
  url = import.meta.env?.VITE_SUPABASE_URL?.trim() || readEnvVar('VITE_SUPABASE_URL'),
  anonKey = import.meta.env?.VITE_SUPABASE_ANON_KEY?.trim() || readEnvVar('VITE_SUPABASE_ANON_KEY'),
} = {}) {
  if (!isValidSupabaseConfig(url, anonKey)) {
    return null
  }

  return createClient(url, anonKey, {
    auth: {
      flowType: 'pkce',
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
    },
  })
}

export const supabase = createSupabaseClientFromEnv()
export const isSupabaseConfigured = Boolean(supabase)
