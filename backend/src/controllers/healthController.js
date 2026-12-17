import { getEnvConfig, isGeminiConfigured } from '../config/env.js'

export function getHealth(req, res) {
  const env = getEnvConfig()

  res.status(200).json({
    status: 'ok',
    service: 'travelmate-ai-backend',
    environment: env.nodeEnv,
    geminiConfigured: isGeminiConfigured(env),
    geminiModel: env.geminiModel,
    timestamp: new Date().toISOString(),
  })
}
