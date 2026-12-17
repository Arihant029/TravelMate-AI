import { validateConciergeChatRequest } from '../validators/conciergeRequestValidator.js'
import { generateGeminiConciergeReply } from '../services/geminiConciergeService.js'

export function createConciergeController({
  generateConciergeReply = generateGeminiConciergeReply,
} = {}) {
  return async function postConciergeChat(req, res, next) {
    try {
      const validated = validateConciergeChatRequest(req.body)
      const result = await generateConciergeReply(validated)
      res.status(200).json(result)
    } catch (error) {
      next(error)
    }
  }
}
