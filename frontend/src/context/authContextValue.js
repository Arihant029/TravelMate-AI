import { createContext } from 'react'

export const AuthContext = createContext({
  user: null,
  session: null,
  loading: false,
  isAuthenticated: false,
  isConfigured: false,
  displayName: '',
  initials: 'TM',
  signInWithEmail: async () => ({ data: null, error: null }),
  signUpWithEmail: async () => ({ data: null, error: null }),
  signOut: async () => ({ error: null }),
})
