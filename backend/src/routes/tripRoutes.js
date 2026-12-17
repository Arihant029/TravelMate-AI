import { Router } from 'express'
import { createTripController } from '../controllers/tripController.js'

export function createTripRoutes(deps = {}) {
  const router = Router()
  const generateTrip = createTripController(deps)

  router.post('/generate', generateTrip)

  return router
}
