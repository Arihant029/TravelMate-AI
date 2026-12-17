import crypto from 'node:crypto'

export const ALLOWED_ACTIVITY_SLOTS = ['morning', 'afternoon', 'evening']

export const CONCIERGE_CHAT_RESPONSE_SCHEMA = {
  type: 'object',
  properties: {
    reply: { type: 'string' },
    proposal: {
      type: 'object',
      nullable: true,
      properties: {
        type: { type: 'string', enum: ['replace_activity'] },
        dayNumber: { type: 'integer' },
        slot: { type: 'string', enum: ALLOWED_ACTIVITY_SLOTS },
        originalActivity: { type: 'string' },
        replacement: {
          type: 'object',
          properties: {
            activity: { type: 'string' },
            attraction: { type: 'string' },
            timeWindow: { type: 'string' },
            notes: { type: 'string' },
            estimatedCostINR: { type: 'number', nullable: true },
          },
          required: ['attraction', 'notes'],
        },
        reason: { type: 'string' },
        estimatedCostImpact: {
          type: 'object',
          nullable: true,
          properties: {
            deltaINR: { type: 'number', nullable: true },
            direction: {
              type: 'string',
              enum: ['save', 'increase', 'neutral', 'unknown'],
            },
            label: { type: 'string' },
          },
          required: ['direction', 'label'],
        },
      },
      required: [
        'type',
        'dayNumber',
        'slot',
        'originalActivity',
        'replacement',
        'reason',
      ],
    },
  },
  required: ['reply'],
}

function cleanText(value, maxLen = 200) {
  if (typeof value !== 'string') return ''
  return value.trim().replace(/\s+/g, ' ').slice(0, maxLen)
}

function normalizeMatch(value) {
  return cleanText(value, 160).toLowerCase()
}

/**
 * Validates and normalizes an optional `replace_activity` proposal against
 * the sanitized itineraryContext. Rejects malformed, mismatched, or unsupported
 * proposals rather than returning invalid edits.
 */
export function validateAndNormalizeProposal(rawProposal, itineraryContext) {
  if (rawProposal === null || rawProposal === undefined) {
    return { proposal: null, rejectedReason: null }
  }

  if (typeof rawProposal !== 'object' || Array.isArray(rawProposal)) {
    return { proposal: null, rejectedReason: 'MALFORMED_PROPOSAL' }
  }

  const days = Array.isArray(itineraryContext?.daysSummary)
    ? itineraryContext.daysSummary
    : []
  if (days.length === 0) {
    return { proposal: null, rejectedReason: 'NO_ITINERARY_CONTEXT' }
  }

  if (rawProposal.type !== 'replace_activity') {
    return { proposal: null, rejectedReason: 'UNSUPPORTED_PROPOSAL_TYPE' }
  }

  const dayNumber = Number(rawProposal.dayNumber)
  if (!Number.isInteger(dayNumber) || dayNumber < 1) {
    return { proposal: null, rejectedReason: 'INVALID_DAY_NUMBER' }
  }

  const slot = String(rawProposal.slot || '').trim().toLowerCase()
  if (!ALLOWED_ACTIVITY_SLOTS.includes(slot)) {
    return { proposal: null, rejectedReason: 'INVALID_ACTIVITY_SLOT' }
  }

  const targetDay = days.find((d) => Number(d.dayNumber) === dayNumber)
  const expectedActivity = cleanText(targetDay?.slots?.[slot], 120)
  if (!targetDay || !expectedActivity) {
    return { proposal: null, rejectedReason: 'TARGET_SLOT_NOT_FOUND' }
  }

  const originalActivity = cleanText(rawProposal.originalActivity, 120)
  if (
    !originalActivity ||
    normalizeMatch(originalActivity) !== normalizeMatch(expectedActivity)
  ) {
    return { proposal: null, rejectedReason: 'ORIGINAL_ACTIVITY_MISMATCH' }
  }

  const rawReplacement = rawProposal.replacement
  if (!rawReplacement || typeof rawReplacement !== 'object') {
    return { proposal: null, rejectedReason: 'MISSING_REPLACEMENT' }
  }

  const newActivity = cleanText(rawReplacement.activity, 120)
  const newAttraction = cleanText(rawReplacement.attraction, 120)
  const newNotes = cleanText(rawReplacement.notes, 300)
  const reason = cleanText(rawProposal.reason, 280)
  if (!newAttraction || !newNotes || !reason) {
    return { proposal: null, rejectedReason: 'INCOMPLETE_PROPOSAL_FIELDS' }
  }

  if (normalizeMatch(newAttraction) === normalizeMatch(expectedActivity)) {
    return { proposal: null, rejectedReason: 'NOOP_REPLACEMENT' }
  }

  const replacement = {
    activity: newActivity || newAttraction,
    attraction: newAttraction,
    timeWindow: cleanText(rawReplacement.timeWindow, 40) || undefined,
    notes: newNotes,
  }

  if (
    rawReplacement.estimatedCostINR !== null &&
    rawReplacement.estimatedCostINR !== undefined
  ) {
    const estCost = Number(rawReplacement.estimatedCostINR)
    if (Number.isFinite(estCost) && estCost >= 0) {
      replacement.estimatedCostINR = Math.round(estCost)
    }
  }

  let estimatedCostImpact = null
  const rawImpact = rawProposal.estimatedCostImpact
  if (rawImpact && typeof rawImpact === 'object' && !Array.isArray(rawImpact)) {
    const allowedDirections = ['save', 'increase', 'neutral', 'unknown']
    const direction = allowedDirections.includes(rawImpact.direction)
      ? rawImpact.direction
      : 'unknown'
    const label = cleanText(rawImpact.label, 80)
    const rawDelta = rawImpact.deltaINR
    const deltaINR =
      rawDelta !== null &&
      rawDelta !== undefined &&
      Number.isFinite(Number(rawDelta))
        ? Math.round(Number(rawDelta))
        : null

    if (label) {
      estimatedCostImpact = { deltaINR, direction, label }
    }
  }

  return {
    proposal: {
      proposalId: crypto.randomUUID(),
      type: 'replace_activity',
      dayNumber,
      slot,
      originalActivity: expectedActivity,
      replacement,
      reason,
      ...(estimatedCostImpact ? { estimatedCostImpact } : {}),
    },
    rejectedReason: null,
  }
}
