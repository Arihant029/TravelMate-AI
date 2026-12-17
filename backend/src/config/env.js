import dotenv from 'dotenv'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
dotenv.config({ path: path.resolve(__dirname, '../../.env') })

const DEFAULT_ORIGINS = ['http://localhost:5173', 'http://localhost:5174']

function parseOrigins(rawOrigins) {
  if (!rawOrigins || !rawOrigins.trim()) {
    return DEFAULT_ORIGINS
  }
  return rawOrigins
    .split(',')
    .map((origin) => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean)
}

function parseTrustProxy(rawValue) {
  if (rawValue === undefined || rawValue === null) return false
  const trimmed = String(rawValue).trim().toLowerCase()
  if (!trimmed || trimmed === 'false' || trimmed === '0') return false
  if (trimmed === 'true') return true
  const asNum = Number(trimmed)
  if (Number.isInteger(asNum) && asNum >= 0) return asNum
  return String(rawValue).trim()
}

export function getEnvConfig() {
  const port = Number(process.env.PORT) || 5000
  const timeoutMs = Number(process.env.GEMINI_TIMEOUT_MS) || 90000

  return {
    port,
    nodeEnv: process.env.NODE_ENV || 'development',
    corsOrigins: parseOrigins(process.env.CORS_ORIGIN),
    trustProxy: parseTrustProxy(process.env.TRUST_PROXY),
    geminiApiKey: (process.env.GEMINI_API_KEY || '').trim(),
    geminiModel: (process.env.GEMINI_MODEL || 'gemini-2.5-flash').trim(),
    geminiTimeoutMs: Math.max(5000, timeoutMs),
    supabaseUrl: (process.env.SUPABASE_URL || '').trim(),
    supabaseAnonKey: (process.env.SUPABASE_ANON_KEY || '').trim(),
  }
}

export function isGeminiConfigured(env = getEnvConfig()) {
  return (
    Boolean(env.geminiApiKey) &&
    env.geminiApiKey !== 'your_gemini_api_key_here'
  )
}
