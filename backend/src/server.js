import { createApp } from './app.js'
import { getEnvConfig, isGeminiConfigured } from './config/env.js'

const env = getEnvConfig()
const app = createApp()

app.listen(env.port, () => {
  console.log(
    `[TravelMate AI Backend] Listening on http://localhost:${env.port} (${env.nodeEnv})`,
  )
  console.log(
    `[TravelMate AI Backend] Model: ${env.geminiModel} | Gemini Key Configured: ${isGeminiConfigured(env)}`,
  )
})
