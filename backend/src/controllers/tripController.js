import { validateTripGenerationRequest } from '../validators/tripRequestValidator.js'
import { generateGeminiItinerary } from '../services/geminiItineraryService.js'

export function createTripController({
  generateItinerary = generateGeminiItinerary,
} = {}) {
  return async function generateTrip(req, res, next) {
    try {
      const validatedParams = validateTripGenerationRequest(req.body)
      const result = await generateItinerary(validatedParams)

      return res.status(200).json({
        request: validatedParams,
        itinerary: result.itinerary,
        meta: result.meta,
      })
    } catch (error) {
      return next(error)
    }
  }
}
