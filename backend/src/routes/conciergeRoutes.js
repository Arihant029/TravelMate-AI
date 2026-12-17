import { Router } from 'express'
import { createConciergeController } from '../controllers/conciergeController.js'

export function createConciergeRoutes(deps = {}) {
  const router = Router()
  const postChat = createConciergeController(deps)

  router.post('/chat', postChat)

  return router
}
