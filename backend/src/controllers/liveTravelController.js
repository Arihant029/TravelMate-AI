import {
  validateLiveFlightSearch,
  validateLiveHotelSearch,
} from '../validators/liveTravelValidator.js'
import {
  searchLiveFlights,
  searchLiveHotels,
} from '../services/routeAnyDayService.js'

export function createLiveTravelController({
  searchFlights = searchLiveFlights,
  searchHotels = searchLiveHotels,
} = {}) {
  return {
    async postSearchFlights(req, res, next) {
      try {
        const validated = validateLiveFlightSearch(req.body)
        const result = await searchFlights(validated)
        res.status(200).json(result)
      } catch (error) {
        next(error)
      }
    },

    async postSearchHotels(req, res, next) {
      try {
        const validated = validateLiveHotelSearch(req.body)
        const result = await searchHotels(validated)
        res.status(200).json(result)
      } catch (error) {
        next(error)
      }
    },
  }
}
