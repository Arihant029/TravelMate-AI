import { useEffect, useMemo, useState } from 'react'
import { AuthContext } from './authContextValue'
import { isSupabaseConfigured, supabase } from '../lib/supabaseClient'

function formatDisplayName(user) {
  if (!user) return ''
  const fullName = user.user_metadata?.full_name?.trim()
  if (fullName) return fullName
  if (user.email) return user.email.split('@')[0]
  return 'Traveller'
}

function getInitials(user) {
  const name = formatDisplayName(user)
  if (!name) return 'TM'
  const parts = name.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) {
    return `${parts[0][0]}${parts[1][0]}`.toUpperCase()
  }
  return name.slice(0, 2).toUpperCase()
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(isSupabaseConfigured)

  useEffect(() => {
    if (!supabase) return undefined

    let active = true

    const initSession = async () => {
      try {
        const searchParams =
          typeof window !== 'undefined'
            ? new URLSearchParams(window.location.search)
            : null
        const authCode = searchParams?.get('code')

        let { data } = await supabase.auth.getSession()

        if (!data?.session && authCode) {
          const exchanged = await supabase.auth.exchangeCodeForSession(authCode)
          if (!exchanged.error && exchanged.data?.session) {
            data = { session: exchanged.data.session }
          }
        }

        if (authCode && typeof window !== 'undefined' && window.history?.replaceState) {
          searchParams.delete('code')
          searchParams.delete('state')
          const nextSearch = searchParams.toString()
          const cleanUrl = `${window.location.pathname}${nextSearch ? `?${nextSearch}` : ''}${window.location.hash}`
          window.history.replaceState({}, document.title, cleanUrl)
        }

        if (!active) return
        setSession(data?.session || null)
        setUser(data?.session?.user || null)
      } catch {
        if (!active) return
        setSession(null)
        setUser(null)
      } finally {
        if (active) setLoading(false)
      }
    }

    initSession()

    const { data: authListener } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        if (!active) return
        setSession(nextSession || null)
        setUser(nextSession?.user || null)
        setLoading(false)
      },
    )

    return () => {
      active = false
      authListener?.subscription?.unsubscribe()
    }
  }, [])

  const value = useMemo(() => {
    const signInWithEmail = async ({ email, password }) => {
      if (!supabase) {
        return {
          data: null,
          error: new Error(
            'Supabase authentication is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to frontend/.env.',
          ),
        }
      }
      return supabase.auth.signInWithPassword({ email, password })
    }

    const signUpWithEmail = async ({ fullName, email, password }) => {
      if (!supabase) {
        return {
          data: null,
          error: new Error(
            'Supabase authentication is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to frontend/.env.',
          ),
        }
      }
      return supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            full_name: fullName,
          },
        },
      })
    }

    const signInWithGoogle = async (redirectPath = '/') => {
      if (!supabase) {
        return {
          data: null,
          error: new Error(
            'Supabase authentication is not configured. Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to frontend/.env.',
          ),
        }
      }
      const safePath =
        typeof redirectPath === 'string' && redirectPath.startsWith('/')
          ? redirectPath
          : '/'
      const origin =
        typeof window !== 'undefined' && window.location?.origin
          ? window.location.origin
          : ''
      return supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          redirectTo: origin ? `${origin}${safePath}` : undefined,
        },
      })
    }

    const signOut = async () => {
      if (!supabase) return { error: null }
      const res = await supabase.auth.signOut()
      if (!res.error) {
        setSession(null)
        setUser(null)
      }
      return res
    }

    return {
      user,
      session,
      loading,
      isAuthenticated: Boolean(user),
      isConfigured: isSupabaseConfigured,
      displayName: formatDisplayName(user),
      initials: getInitials(user),
      signInWithEmail,
      signUpWithEmail,
      signInWithGoogle,
      signOut,
    }
  }, [user, session, loading])

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
