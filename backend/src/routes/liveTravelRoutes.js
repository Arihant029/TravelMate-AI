import { Router } from 'express'
import { createLiveTravelController } from '../controllers/liveTravelController.js'

export function createLiveTravelRoutes(deps = {}) {
  const router = Router()
  const controller = createLiveTravelController(deps)

  router.post('/flights/search', controller.postSearchFlights)
  router.post('/hotels/search', controller.postSearchHotels)

  return router
}
