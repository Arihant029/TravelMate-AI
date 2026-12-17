import { createClient } from '@supabase/supabase-js'
import { getEnvConfig } from '../config/env.js'

export function createOptionalAuth({ verifyToken } = {}) {
  const env = getEnvConfig()

  const client = !verifyToken && env.supabaseUrl && env.supabaseAnonKey
    ? createClient(env.supabaseUrl, env.supabaseAnonKey, {
        global: {
          fetch: (input, init = {}) => {
            const timeout = AbortSignal.timeout(8000)
            const signal = init.signal
              ? AbortSignal.any([init.signal, timeout])
              : timeout
            return fetch(input, { ...init, signal })
          },
        },
        auth: {
          persistSession: false,
          autoRefreshToken: false,
          detectSessionInUrl: false,
        },
      })
    : null

  const verify = verifyToken || (client
    ? async token => client.auth.getUser(token)
    : null)

  return async function optionalAuth(req, res, next) {
    req.authUser = null

    const header = req.headers.authorization

    if (header === undefined) {
      return next()
    }

    const match = /^Bearer\s+(\S+)$/i.exec(header)

    if (!match || match[1].length > 8192) {
      return res.status(401).json({
        error: {
          code: 'INVALID_AUTH_TOKEN',
          message: 'Invalid authentication token.',
        },
      })
    }

    if (!verify) {
      return res.status(503).json({
        error: {
          code: 'AUTH_UNAVAILABLE',
          message: 'Authentication is temporarily unavailable.',
        },
      })
    }

    try {
      const { data, error } = await verify(match[1])

      if (error && (!error.status || error.status >= 500 || error.status === 429)) {
        return res.status(503).json({
          error: {
            code: 'AUTH_UNAVAILABLE',
            message: 'Authentication is temporarily unavailable.',
          },
        })
      }

      if (error || !data?.user?.id) {
        return res.status(401).json({
          error: {
            code: 'INVALID_AUTH_TOKEN',
            message: 'Your session is invalid or expired. Please sign in again.',
          },
        })
      }

      req.authUser = { id: data.user.id }
      return next()
    } catch {
      return res.status(503).json({
        error: {
          code: 'AUTH_UNAVAILABLE',
          message: 'Authentication is temporarily unavailable.',
        },
      })
    }
  }
}
