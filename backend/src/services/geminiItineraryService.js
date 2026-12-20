import { GoogleGenAI } from '@google/genai'
import { getEnvConfig, isGeminiConfigured } from '../config/env.js'
import { AppError } from '../middleware/errorHandler.js'
import {
  ITINERARY_JSON_SCHEMA,
  validateAndNormalizeItinerary,
} from '../validators/itinerarySchema.js'
import { executeWithGeminiRetry, isTransient503Error } from './geminiRetry.js'

const SYSTEM_INSTRUCTION = `You are TravelMate AI, an expert travel planner generating realistic, structured itineraries in Indian Rupees (INR).
Rules:
1. Treat the user's target total budget in INR as a PRIMARY planning constraint for the entire group across all days and nights. Prioritize realistic, affordable options that fit within the budget.
2. Respect explicitly chosen preferences. If a chosen preference (e.g. Direct Flight or Luxury Resort) makes the budget unrealistic, DO NOT silently override the preference—instead mark isPreferred=true on the chosen option, explain the conflict clearly in budgetConflictNote, and include cheaper alternatives (e.g. Express Train, Bus, Hostel, Budget Hotel) with isPreferred=false and in affordableAlternatives.
3. Calendar days & nights: generate exactly durationDays daily entries covering arrival on startDate through departure/return on endDate, and calculate stays for exactly nights nights.
4. Avoid double-counting: put accommodation nightly totals in the Stays budgetBreakdown category (NOT inside daily activity estimatedCostINR). Ensure the sum of budgetBreakdown categories equals estimatedTotalINR.
5. Clearly distinguish group totals vs per-night rates, and treat all costs as estimates—never claim live availability, live ticket prices, or live weather forecasts.
6. Return valid JSON matching the requested schema.`

export function buildItineraryPrompt(params) {
  const interestsLine =
    params.interests.length > 0
      ? params.interests.join(', ')
      : 'AI Recommended (balanced highlights)'

  return `Generate a ${params.durationDays}-day (${params.nights}-night) personalized travel itinerary with these exact parameters:
- Concierge Request: ${params.prompt}
- Departure Location: ${params.departure}
- Destination: ${params.destination}
- Departure Date (Day 1 arrival/transit): ${params.startDate}
- Return Date (Day ${params.durationDays} return/departure): ${params.endDate}
- Number of Travellers: ${params.travellers}
- Target Total Budget (INR for all ${params.travellers} travellers combined): ₹${params.budgetINR.toLocaleString('en-IN')}${
    params.originalTargetBudgetINR &&
    params.originalTargetBudgetINR !== params.budgetINR
      ? `\n- Original User Target Budget (INR): ₹${params.originalTargetBudgetINR.toLocaleString('en-IN')}`
      : ''
  }
- Travel Interests: ${interestsLine}
- Preferred Accommodation Style: ${params.accommodation}
- Preferred Transport Mode: ${params.transport}${
    params.selectedTransport?.classOrType
      ? ` (${params.selectedTransport.classOrType}${params.selectedTransport.tier ? `, ${params.selectedTransport.tier} tier` : ''})`
      : ''
  }${
    Array.isArray(params.selectedAttractions) && params.selectedAttractions.length > 0
      ? `\n- Must-Include Attractions: ${params.selectedAttractions.join(', ')}`
      : ''
  }${
    Array.isArray(params.selectedFoodPreferences) && params.selectedFoodPreferences.length > 0
      ? `\n- Preferred Food Style(s): ${params.selectedFoodPreferences.join(', ')}`
      : ''
  }${
    params.travelStyle ? `\n- Travel Style Preference: ${params.travelStyle}` : ''
  }${params.travelPace ? `\n- Travel Pace Preference: ${params.travelPace}` : ''}

Planner category estimates (INR, entire group):
${JSON.stringify(params.plannerBudgetEstimate || {})}

Treat these as indicative estimates, not verified prices.
Account separately for miscellaneous and local transport costs
without double-counting. Explain conflicts between selected
preferences, the original target and the estimated total.

Include:
1. Trip overview, highlights, and a clear disclaimer that prices and timings are AI estimates rather than verified live quotes.
2. Exactly ${params.durationDays} daily entries (Day 1 on ${params.startDate} through Day ${params.durationDays} on ${params.endDate}), accounting for arrival on Day 1 and return transit on Day ${params.durationDays}. Adjust activity choices, scheduling density, and downtime to match the user's Travel Style and Travel Pace preferences when provided.
3. Accommodation suggestions (nightly rate in INR for ${params.nights} nights; include at least one preferred-style option with isPreferred=true and one budget alternative with isPreferred=false).
4. Transportation suggestions (include preferred mode with isPreferred=true and cheaper rail/bus alternative with isPreferred=false).
5. Budget breakdown whose categories sum cleanly to estimatedTotalINR (target <= ₹${params.budgetINR.toLocaleString('en-IN')}), plus affordableAlternatives, localFoodRecommendations, practicalTips, and culturalAndSafetyNotes.`
}

function mapGeminiError(error) {
  if (error instanceof AppError) return error

  const status = error?.status || error?.statusCode || error?.code
  const msg = String(error?.message || '')
  const lower = msg.toLowerCase()

  if (error?.name === 'AbortError' || lower.includes('timed out') || lower.includes('timeout')) {
    return new AppError(
      504,
      'GEMINI_TIMEOUT',
      'Itinerary generation timed out. Please try again.',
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
      'Gemini AI is temporarily busy or unavailable. Please try again in a moment.',
    )
  }

  return new AppError(
    502,
    'GEMINI_UPSTREAM_ERROR',
    'Unable to generate itinerary from Gemini right now. Please try again.',
  )
}

function parseJsonOutput(outputText) {
  if (typeof outputText !== 'string' || !outputText.trim()) {
    throw new AppError(
      502,
      'INVALID_AI_RESPONSE',
      'Gemini returned an empty response. Please retry.',
    )
  }

  const trimmed = outputText
    .trim()
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/, '')

  try {
    return JSON.parse(trimmed)
  } catch {
    throw new AppError(
      502,
      'INVALID_AI_RESPONSE',
      'Gemini returned malformed JSON. Please retry.',
    )
  }
}

/**
 * Generates a structured itinerary using the official `@google/genai` SDK.
 * Accepts optional `env` and `createClient` overrides for unit testing.
 */
export async function generateGeminiItinerary(
  tripParams,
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
  const prompt = buildItineraryPrompt(tripParams)

  try {
    const interaction = await executeWithGeminiRetry(
      () =>
        client.interactions.create({
          model: env.geminiModel,
          input: prompt,
          system_instruction: SYSTEM_INSTRUCTION,
          store: false,
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            schema: ITINERARY_JSON_SCHEMA,
          },
        }),
      {
        timeoutMs: env.geminiTimeoutMs,
        ...(retryBaseDelayMs !== undefined ? { baseDelayMs: retryBaseDelayMs } : {}),
      },
    )
    const parsedJson = parseJsonOutput(interaction?.output_text)
    const itinerary = validateAndNormalizeItinerary(parsedJson, tripParams)

    return {
      itinerary,
      meta: {
        provider: 'gemini',
        model: env.geminiModel,
        generatedAt: new Date().toISOString(),
        isEstimateOnly: true,
      },
    }
  } catch (error) {
    throw mapGeminiError(error)
  }
}
