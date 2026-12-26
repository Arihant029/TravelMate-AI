import express from 'express'
import cors from 'cors'
import helmet from 'helmet'
import { createOptionalAuth } from './middleware/optionalAuth.js'
import { rateLimit, ipKeyGenerator } from 'express-rate-limit'
import { getEnvConfig } from './config/env.js'
import healthRoutes from './routes/healthRoutes.js'
import { createTripRoutes } from './routes/tripRoutes.js'
import { createConciergeRoutes } from './routes/conciergeRoutes.js'
import { createLiveTravelRoutes } from './routes/liveTravelRoutes.js'
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js'

export function createApp({
  generateItinerary,
  generateConciergeReply,
  searchLiveFlights,
  searchLiveHotels,
  verifyToken,
} = {}) {
  const env = getEnvConfig()
  const app = express()

  if (env.trustProxy) {
    app.set('trust proxy', env.trustProxy)
  }

  app.use(
    cors({
      origin(origin, callback) {
        // Allow server-to-server / curl / same-origin requests with no Origin header
        if (!origin) return callback(null, true)
        if (env.corsOrigins.includes(origin)) {
          return callback(null, true)
        }
        return callback(new Error('CORS origin denied'))
      },
      methods: ['GET', 'POST', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
    }),
  )

  
  app.disable('x-powered-by')
  app.use(helmet())

  const createLimiter = (windowMs, limit) => rateLimit({
    windowMs,
    limit,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Too many requests. Please try again later.',
      },
    },
  })

  app.use('/api/health', createLimiter(60 * 1000, 60))
  app.use('/api/trips', createLimiter(15 * 60 * 1000, 30))
  app.use('/api/concierge', createLimiter(15 * 60 * 1000, 90))
  app.use('/api/live', createLimiter(15 * 60 * 1000, 30))

  app.use(express.json({ limit: '64kb' }))

  const optionalAuth = createOptionalAuth({ verifyToken })
  app.use('/api/trips', optionalAuth)
  app.use('/api/concierge', optionalAuth)
  app.use('/api/live', optionalAuth)

  const createIdentityLimiter = (guestLimit, userLimit) => rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: req => req.authUser ? userLimit : guestLimit,
    keyGenerator: req => req.authUser
      ? `user:${req.authUser.id}`
      : `guest:${ipKeyGenerator(req.ip)}`,
    standardHeaders: 'draft-7',
    legacyHeaders: false,
    message: {
      error: {
        code: 'RATE_LIMIT_EXCEEDED',
        message: 'Request limit reached. Please try again later.',
      },
    },
  })

  app.use('/api/trips', createIdentityLimiter(3, 10))
  app.use('/api/concierge', createIdentityLimiter(10, 30))
  app.use('/api/live', createIdentityLimiter(5, 15))

  app.use('/api/health', healthRoutes)
  app.use('/api/trips', createTripRoutes({ generateItinerary }))
  app.use('/api/concierge', createConciergeRoutes({ generateConciergeReply }))
  app.use(
    '/api/live',
    createLiveTravelRoutes({
      searchFlights: searchLiveFlights,
      searchHotels: searchLiveHotels,
    }),
  )

  app.use(notFoundHandler)
  app.use(errorHandler)

  return app
}
