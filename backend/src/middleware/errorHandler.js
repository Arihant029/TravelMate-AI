/**
 * Operational application error with HTTP status code and machine-readable code.
 */
export class AppError extends Error {
  constructor(statusCode, code, message, details = null) {
    super(message)
    this.name = 'AppError'
    this.statusCode = statusCode
    this.code = code
    this.details = details
  }
}

export function notFoundHandler(req, res) {
  res.status(404).json({
    error: {
      code: 'NOT_FOUND',
      message: `Route ${req.method} ${req.originalUrl} not found.`,
    },
  })
}

export function errorHandler(err, req, res, _next) {
  if (err?.type === 'entity.parse.failed') {
    return res.status(400).json({
      error: {
        code: 'INVALID_JSON',
        message: 'Request body must be valid JSON.',
      },
    })
  }

  if (err?.message === 'CORS origin denied') {
    return res.status(403).json({
      error: {
        code: 'CORS_FORBIDDEN',
        message: 'Origin is not permitted by CORS policy.',
      },
    })
  }

  const statusCode = err instanceof AppError ? err.statusCode : 500
  const code = err instanceof AppError ? err.code : 'INTERNAL_ERROR'
  const message =
    err instanceof AppError
      ? err.message
      : 'An unexpected server error occurred.'

  if (statusCode >= 500 && process.env.NODE_ENV !== 'test') {
    console.error(`[${code}] ${req.method} ${req.originalUrl}: ${err.message}`)
  }

  const payload = {
    error: {
      code,
      message,
    },
  }

  if (err instanceof AppError && err.details) {
    payload.error.details = err.details
  }

  return res.status(statusCode).json(payload)
}
