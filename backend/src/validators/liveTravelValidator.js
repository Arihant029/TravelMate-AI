import { AppError } from '../middleware/errorHandler.js'

const VALID_CABINS = ['economy', 'premium_economy', 'business', 'first']

function isValidIsoDate(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false
  }
  const d = new Date(`${value}T00:00:00Z`)
  return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(value)
}

function getTodayUtcISO() {
  return new Date().toISOString().slice(0, 10)
}

export function validateLiveFlightSearch(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.')
  }

  const errors = {}
  const origin = String(body.origin || '').trim().slice(0, 60)
  const destination = String(body.destination || '').trim().slice(0, 60)
  const departureDate = String(body.departureDate || '').trim()
  const returnDate = body.returnDate ? String(body.returnDate).trim() : ''
  const today = getTodayUtcISO()

  if (!origin || origin.length < 2) {
    errors.origin = 'Origin city or IATA code is required.'
  }
  if (!destination || destination.length < 2) {
    errors.destination = 'Destination city or IATA code is required.'
  }
  if (!isValidIsoDate(departureDate) || departureDate < today) {
    errors.departureDate = 'Departure date must be today or a future YYYY-MM-DD date.'
  }
  if (returnDate) {
    if (!isValidIsoDate(returnDate) || returnDate < departureDate) {
      errors.returnDate = 'Return date must be on or after departure date.'
    }
  }

  const adults = Number(body.adults ?? 2)
  if (!Number.isInteger(adults) || adults < 1 || adults > 9) {
    errors.adults = 'Adults must be an integer between 1 and 9.'
  }

  const cabin = String(body.cabin || 'economy').trim().toLowerCase()
  if (!VALID_CABINS.includes(cabin)) {
    errors.cabin = `Cabin must be one of: ${VALID_CABINS.join(', ')}.`
  }

  const limit = Math.min(10, Math.max(1, Number(body.limit ?? 5) || 5))

  if (Object.keys(errors).length > 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid live flight search parameters.', errors)
  }

  return {
    origin,
    destination,
    departureDate,
    returnDate,
    adults,
    cabin,
    limit,
  }
}

export function validateLiveHotelSearch(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Request body must be a JSON object.')
  }

  const errors = {}
  const location = String(body.location || '').trim().slice(0, 100)
  const checkIn = String(body.checkIn || '').trim()
  const checkOut = String(body.checkOut || '').trim()
  const today = getTodayUtcISO()

  if (!location || location.length < 2) {
    errors.location = 'Destination location is required.'
  }
  if (!isValidIsoDate(checkIn) || checkIn < today) {
    errors.checkIn = 'Check-in date must be today or a future YYYY-MM-DD date.'
  }
  if (!isValidIsoDate(checkOut) || checkOut <= checkIn) {
    errors.checkOut = 'Check-out date must be after check-in date.'
  }

  const guests = Number(body.guests ?? 2)
  if (!Number.isInteger(guests) || guests < 1 || guests > 9) {
    errors.guests = 'Guests must be an integer between 1 and 9.'
  }

  const limit = Math.min(10, Math.max(1, Number(body.limit ?? 5) || 5))
  const freeCancellation = Boolean(body.freeCancellation)

  if (Object.keys(errors).length > 0) {
    throw new AppError(400, 'VALIDATION_ERROR', 'Invalid live hotel search parameters.', errors)
  }

  return {
    location,
    checkIn,
    checkOut,
    guests,
    limit,
    freeCancellation,
  }
}
