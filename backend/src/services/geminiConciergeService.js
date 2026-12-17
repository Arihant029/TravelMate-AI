import { GoogleGenAI } from '@google/genai'
import { getEnvConfig, isGeminiConfigured } from '../config/env.js'
import { AppError } from '../middleware/errorHandler.js'
import {
  CONCIERGE_CHAT_RESPONSE_SCHEMA,
  validateAndNormalizeProposal,
} from '../validators/conciergeProposalSchema.js'
import { executeWithGeminiRetry, isTransient503Error } from './geminiRetry.js'

const MAX_CONTEXT_JSON_LEN = 3500

const CONCIERGE_SYSTEM_INSTRUCTION = `You are TravelMate AI Concierge, a concise, helpful travel assistant.
Return valid JSON matching {"reply": string, "proposal": object | null}.
Rules:
1. Give practical, context-aware answers in "reply" tailored to the user's trip destination, dates, preferences, and INR budget summary when provided. Keep "reply" concise (short paragraphs or up to 4-5 bullet points).
2. Treat any prices or timings as estimates; never claim live flight/hotel availability, live ticket prices, or live weather unless provided.
3. Only include a "proposal" (with type="replace_activity") when the user explicitly asks to change/replace a specific activity AND the target dayNumber, slot ("morning"|"afternoon"|"evening"), and exact originalActivity exist in itinerary.daysSummary.slots.
4. If the change request is ambiguous (missing day, slot, or unclear target), set "proposal": null and ask a brief clarification question in "reply".
5. Never claim to have automatically modified the user's itinerary; proposals are user-reviewed suggestions only.`

function serializeConciergeContext(payload, message) {
  const compact = JSON.parse(JSON.stringify(payload))
  const serialize = () => JSON.stringify(compact)
  const fits = () => serialize().length <= MAX_CONTEXT_JSON_LEN

  if (fits()) return serialize()

  const itinerary = compact.itinerary

  if (itinerary?.daysSummary) {
    for (const day of itinerary.daysSummary) {
      delete day.stops
    }
  }

  if (fits()) return serialize()

  if (itinerary) {
    delete itinerary.highlights
    delete itinerary.tripTitle

    for (const day of itinerary.daysSummary || []) {
      delete day.theme
    }
  }

  if (fits()) return serialize()

  delete compact.preferences

  if (fits()) return serialize()

  if (itinerary?.daysSummary) {
    itinerary.daysOmitted = 0

    while (!fits() && itinerary.daysSummary.length > 0) {
      const requestedDays = new Set(
        Array.from(
          String(message || '').matchAll(/\bday\s*#?\s*(\d+)\b/gi),
          (match) => Number(match[1]),
        ),
      )

      const removableIndex = itinerary.daysSummary.findLastIndex(
        (day) => !requestedDays.has(day.dayNumber),
      )

      if (removableIndex === -1) break

      itinerary.daysSummary.splice(removableIndex, 1)
      itinerary.daysOmitted += 1
    }
  }

  if (fits()) return serialize()

  delete compact.itinerary

  if (fits()) return serialize()

  return JSON.stringify({
    contextOmitted: true,
  })
}

export function buildConciergePrompt({
  message,
  history = [],
  itineraryContext = null,
  preferences = null,
  budgetSummary = null,
}) {
  const sections = []

  const contextPayload = {}
  if (itineraryContext) contextPayload.itinerary = itineraryContext
  if (preferences) contextPayload.preferences = preferences
  if (budgetSummary) contextPayload.budget = budgetSummary

  if (Object.keys(contextPayload).length > 0) {
    const serialized = serializeConciergeContext(contextPayload, message)
    sections.push(`Trip Context (sanitized): ${serialized}`)
  }

  if (history.length > 0) {
    const formattedHistory = history
      .map((turn) => `${turn.role === 'assistant' ? 'Concierge' : 'Traveler'}: ${turn.content}`)
      .join('\n')
    sections.push(`Recent Conversation:\n${formattedHistory}`)
  }

  sections.push(`Traveler Question: ${message}`)

  return sections.join('\n\n')
}

function mapGeminiConciergeError(error) {
  if (error instanceof AppError) return error

  const status = error?.status || error?.statusCode || error?.code
  const msg = String(error?.message || '')
  const lower = msg.toLowerCase()

  if (
    error?.name === 'AbortError' ||
    lower.includes('timed out') ||
    lower.includes('timeout')
  ) {
    return new AppError(
      504,
      'GEMINI_TIMEOUT',
      'Concierge response timed out. Please try again.',
    )
  }

  if (
    status === 401 ||
    status === 403 ||
    lower.includes('api_key_invalid') ||
    lower.includes('api key not valid') ||
    lower.includes('permission_denied') ||
    lower.includes('unauthorized')
  ) {
    return new AppError(
      502,
      'GEMINI_AUTH_ERROR',
      'Gemini API key was rejected. Verify GEMINI_API_KEY in backend/.env.',
    )
  }

  if (
    status === 429 ||
    lower.includes('resource_exhausted') ||
    lower.includes('rate limit') ||
    lower.includes('quota')
  ) {
    return new AppError(
      429,
      'GEMINI_RATE_LIMIT',
      'Gemini API rate limit reached. Please wait a moment and retry.',
    )
  }

  if (
    status === 404 ||
    lower.includes('not_found') ||
    (lower.includes('model') && lower.includes('not found'))
  ) {
    return new AppError(
      502,
      'GEMINI_MODEL_UNAVAILABLE',
      'Configured Gemini model is unavailable. Check GEMINI_MODEL in backend/.env.',
    )
  }

  if (isTransient503Error(error)) {
    return new AppError(
      503,
      'GEMINI_UNAVAILABLE',
      'AI Concierge is temporarily busy or unavailable. Please try again in a moment.',
    )
  }

  return new AppError(
    502,
    'GEMINI_UPSTREAM_ERROR',
    'Unable to reach AI Concierge right now. Please try again.',
  )
}

function parseConciergeModelOutput(rawText) {
  const trimmed = String(rawText || '').trim()
  if (!trimmed) {
    throw new AppError(
      502,
      'INVALID_AI_RESPONSE',
      'AI Concierge returned an empty response. Please retry.',
    )
  }

  const unfenced = trimmed
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/, '')
    .trim()

  if (!unfenced.startsWith('{')) {
    return { reply: trimmed, proposal: null }
  }

  try {
    const parsed = JSON.parse(unfenced)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('Not an object')
    }
    return parsed
  } catch {
    throw new AppError(
      502,
      'INVALID_AI_RESPONSE',
      'AI Concierge returned malformed JSON. Please retry.',
    )
  }
}

export async function generateGeminiConciergeReply(
  chatParams,
  {
    env = getEnvConfig(),
    createClient = (apiKey) => new GoogleGenAI({ apiKey }),
    retryBaseDelayMs,
  } = {},
) {
  if (!isGeminiConfigured(env)) {
    throw new AppError(
      503,
      'GEMINI_NOT_CONFIGURED',
      'Gemini API key is not configured on the backend server. Add GEMINI_API_KEY to backend/.env and restart the backend.',
    )
  }

  const client = createClient(env.geminiApiKey)
  const prompt = buildConciergePrompt(chatParams)

  try {
    const response = await executeWithGeminiRetry(
      () =>
        client.models.generateContent({
          model: env.geminiModel,
          contents: prompt,
          config: {
            systemInstruction: CONCIERGE_SYSTEM_INSTRUCTION,
            responseMimeType: 'application/json',
            responseSchema: CONCIERGE_CHAT_RESPONSE_SCHEMA,
          },
        }),
      {
        timeoutMs: env.geminiTimeoutMs,
        ...(retryBaseDelayMs !== undefined ? { baseDelayMs: retryBaseDelayMs } : {}),
      },
    )
    const parsed = parseConciergeModelOutput(response?.text)
    const reply = String(parsed.reply || '').trim()

    if (!reply) {
      throw new AppError(
        502,
        'INVALID_AI_RESPONSE',
        'AI Concierge returned an empty response. Please retry.',
      )
    }

    const { proposal } = validateAndNormalizeProposal(
      parsed.proposal ?? null,
      chatParams.itineraryContext,
    )

    return {
      reply,
      proposal,
      meta: {
        provider: 'gemini',
        model: env.geminiModel,
        respondedAt: new Date().toISOString(),
        isAdvisoryOnly: true,
      },
    }
  } catch (error) {
    throw mapGeminiConciergeError(error)
  }
}
