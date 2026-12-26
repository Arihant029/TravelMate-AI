import { fetchRoadRoute } from '../services/routingService'
import { useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AlertCircle, CheckCircle2, Loader2, RefreshCw, Sparkles } from 'lucide-react'

import { WorkspaceLayout } from '../components/layout/WorkspaceLayout'
import { TripParametersForm } from '../components/planner/TripParametersForm'
import { DestinationPreviewCard } from '../components/planner/DestinationPreviewCard'

import {
  NEUTRAL_PLANNER_DEFAULTS,
  PLANNER_PRESETS,
  findSupportedDestination,
} from '../data/mockPlannerData'

import {
  formatINR,
  formatDestinationName,
  formatDateRangeLabel,
  getTodayISO,
  addDaysISO,
  calculateTripDays,
  calculateTripNights,
  computeEndDateForDuration,
  parseTravelPrompt,
  buildPromptFromParams,
  buildPlannerRequestPayload,
} from '../utils/plannerHelpers'

import {
  getTripProfileContext,
  loadPlannerSessionForUser,
  savePlannerSession,
} from '../utils/tripStorage'
import { useDestinationMedia } from '../hooks/useDestinationMedia'
import { useDestinationIntelligence } from '../hooks/useDestinationIntelligence'
import { WeatherSummaryCard } from '../components/weather/WeatherSummaryCard'
import { useAuth } from '../hooks/useAuth'
import { geocodeDestination } from '../services/geocodingService'
import { fetchProfile } from '../services/profileService'
import { generateTripItinerary } from '../services/tripApiService'
import { computeLivePlannerBudget } from '../utils/liveBudgetEstimator'
import {
  buildTransportRouteKey,
  estimateRouteDistanceKm,
} from '../utils/transportOptions'
import {
  buildDestinationChoiceKey,
  buildInterestsFromExploreFood,
} from '../utils/exploreFoodOptions'

function buildInitialState(navState, currentUserId = '') {
  const incomingPrompt = navState?.prompt?.trim() || ''
  const incomingDestinationId = navState?.destinationId || ''
  const incomingDestinationName = navState?.destinationName?.trim() || ''

  // Restore saved session when returning via Edit Trip, Sidebar, or page refresh
  if (!incomingPrompt && !incomingDestinationId && !incomingDestinationName) {
    const saved = loadPlannerSessionForUser(currentUserId)
    if (saved?.form && saved.form.destination) {
      const today = getTodayISO()
      const safeStart =
        saved.form.startDate && saved.form.startDate >= today
          ? saved.form.startDate
          : addDaysISO(today, 7)
      const safeEnd =
        saved.form.endDate && saved.form.endDate >= safeStart
          ? saved.form.endDate
          : addDaysISO(safeStart, 3)

      const restoredRouteKey = buildTransportRouteKey(
        saved.form.departure,
        saved.form.destination,
      )
      const validSelectedTransport =
        saved.form.selectedTransportOption?.routeKey === restoredRouteKey
          ? saved.form.selectedTransportOption
          : null
      const restoredDestKey = buildDestinationChoiceKey(saved.form.destination)
      const validExploreChoices =
        saved.form.selectedExploreChoices?.destinationKey === restoredDestKey
          ? saved.form.selectedExploreChoices
          : null

      return {
        activePresetId: saved.activePresetId || '',
        prompt: saved.prompt || buildPromptFromParams(saved.form),
        form: {
          ...saved.form,
          selectedTransportOption: validSelectedTransport,
          selectedExploreChoices: validExploreChoices,
          startDate: safeStart,
          endDate: safeEnd,
        },
        preferencesCustomized: true,
        isRestoredSession: true,
        hasExplicitDeparture: true,
        hasExplicitBudget: true,
        hasExplicitPreset: false,
        existingResult: saved.generatedResult || null,
        existingSignature: saved.generatedSignature || '',
        profileContext: getTripProfileContext(saved),
        conciergeReply: saved.generatedResult
          ? `Restored your trip to ${saved.form.destination}. Adjust any parameters and regenerate whenever ready.`
          : `Welcome back — your ${saved.form.destination} trip details are ready.`,
      }
    }
  }

  const parsed = parseTravelPrompt(incomingPrompt)
  const matchedPreset = findSupportedDestination(
    incomingDestinationId,
    incomingDestinationName || parsed.destination || incomingPrompt,
  )

  const hasCustomQuery =
    (Boolean(incomingPrompt) || Boolean(incomingDestinationName)) &&
    !matchedPreset
  const defaults =
    matchedPreset ||
    (hasCustomQuery ? NEUTRAL_PLANNER_DEFAULTS : PLANNER_PRESETS.goa)

  const startDate = addDaysISO(getTodayISO(), 7)
  const durationDays = parsed.days || defaults.days || 3
  const endDate = computeEndDateForDuration(startDate, durationDays)

  const destination = formatDestinationName(
    incomingDestinationName ||
      parsed.destination ||
      matchedPreset?.dest ||
      (hasCustomQuery ? '' : PLANNER_PRESETS.goa.dest),
  )

  const departure = formatDestinationName(
    parsed.departure || defaults.departure,
  )

  const form = {
    departure,
    destination,
    startDate,
    endDate,
    travellers: parsed.travellers || 2,
    budget: parsed.budget || defaults.budget,
    originalTargetBudget: parsed.budget || defaults.budget,
    interests: [...defaults.interests],
    accommodation: defaults.accommodation,
    transport: defaults.transport,
  }

  return {
    activePresetId: matchedPreset?.id || (hasCustomQuery ? '' : 'goa'),
    prompt: incomingPrompt || buildPromptFromParams(form),
    form,
    preferencesCustomized: false,
    isRestoredSession: false,
    hasExplicitDeparture: Boolean(parsed.departure),
    hasExplicitBudget: Boolean(parsed.budget),
    hasExplicitPreset: Boolean(matchedPreset),
    existingResult: null,
    existingSignature: '',
    conciergeReply: incomingPrompt
      ? `Loaded your request: "${incomingPrompt}". Review essentials or preferences and click Generate My Trip.`
      : incomingDestinationName
        ? `Selected ${destination} from Explore Destinations. Adjust your dates, departure, or budget and click Generate My Trip.`
        : 'Enter your destination, dates, and INR budget, then click Generate My Trip to build your Gemini itinerary.',
  }
}

function AiTripPlannerWorkspace({ initial }) {
  const navigate = useNavigate()
  const { user, loading: authLoading, isAuthenticated } = useAuth()
  const [activePresetId, setActivePresetId] = useState(initial.activePresetId)
  const [prompt, setPrompt] = useState(initial.prompt)
  const [form, setForm] = useState(initial.form)
  const [preferencesCustomized, setPreferencesCustomized] = useState(
    initial.preferencesCustomized,
  )
  const [profileContext, setProfileContext] = useState(initial.profileContext || null)
  const [preferencesApplied, setPreferencesApplied] = useState(() =>
    Boolean(
      initial.profileContext?.travelStyle || initial.profileContext?.travelPace,
    ),
  )
  const [errors, setErrors] = useState({})

  const [isGenerating, setIsGenerating] = useState(false)
  const [apiError, setApiError] = useState('')

  const abortControllerRef = useRef(null)
  const isGeneratingRef = useRef(false)
  const touchedFieldsRef = useRef(new Set())

  useEffect(() => {
    if (authLoading || !isAuthenticated || initial.isRestoredSession) return

    let cancelled = false
    fetchProfile().then(({ data, error }) => {
      if (cancelled || error || !data) return

      const nextContext = {
        travelStyle: data.travel_style || '',
        travelPace: data.travel_pace || '',
      }
      setProfileContext(nextContext)

      if (initial.isRestoredSession) {
        if (nextContext.travelStyle || nextContext.travelPace) {
          setPreferencesApplied(true)
        }
        return
      }

      const touched = touchedFieldsRef.current
      let appliedAny = Boolean(nextContext.travelStyle || nextContext.travelPace)

      setForm((prev) => {
        const next = { ...prev }

        if (
          data.home_city &&
          !initial.hasExplicitDeparture &&
          !touched.has('departure')
        ) {
          next.departure = formatDestinationName(data.home_city)
          appliedAny = true
        }

        if (
          data.preferred_budget > 0 &&
          !initial.hasExplicitBudget &&
          !touched.has('budget')
        ) {
          next.budget = Number(data.preferred_budget)
          next.originalTargetBudget = Number(data.preferred_budget)
          appliedAny = true
        }

        if (
          Array.isArray(data.interests) &&
          data.interests.length > 0 &&
          !initial.hasExplicitPreset &&
          !touched.has('interests')
        ) {
          next.interests = [...data.interests]
          appliedAny = true
        }

        if (
          data.preferred_accommodation &&
          data.preferred_accommodation !== 'AI Recommended' &&
          !initial.hasExplicitPreset &&
          !touched.has('accommodation')
        ) {
          next.accommodation = data.preferred_accommodation
          appliedAny = true
        }

        if (
          data.preferred_transport &&
          data.preferred_transport !== 'AI Recommended' &&
          !initial.hasExplicitPreset &&
          !touched.has('transport')
        ) {
          next.transport = data.preferred_transport
          appliedAny = true
        }

        return next
      })

      if (appliedAny) {
        setPreferencesApplied(true)
      }
    })

    return () => {
      cancelled = true
    }
  }, [
    authLoading,
    isAuthenticated,
    initial.isRestoredSession,
    initial.hasExplicitDeparture,
    initial.hasExplicitBudget,
    initial.hasExplicitPreset,
  ])

  useEffect(() => {
    return () => {
      abortControllerRef.current?.abort()
    }
  }, [])

  // Persist form & prompt updates to sessionStorage while preserving restored itineraries
  useEffect(() => {
    if (authLoading) return
    const existing = loadPlannerSessionForUser(user?.id || '')
    const preserveRestored = Boolean(initial.isRestoredSession)
    savePlannerSession({
      form,
      prompt,
      activePresetId,
      generatedResult: preserveRestored
        ? existing?.generatedResult || initial.existingResult || null
        : null,
      generatedSignature: preserveRestored
        ? existing?.generatedSignature || initial.existingSignature || ''
        : '',
      profileContext: isAuthenticated ? profileContext : null,
      ownerUserId: user?.id || '',
      savedTripId: preserveRestored ? existing?.savedTripId || '' : '',
      savedTripUpdatedAt: preserveRestored
        ? existing?.savedTripUpdatedAt || ''
        : '',
      savedSignature: preserveRestored ? existing?.savedSignature || '' : '',
    })
  }, [
    authLoading,
    user?.id,
    form,
    prompt,
    activePresetId,
    initial.isRestoredSession,
    initial.existingResult,
    initial.existingSignature,
    profileContext,
    isAuthenticated,
  ])

  const preview = useDestinationMedia(form.destination, activePresetId)
  const intel = useDestinationIntelligence(form.destination)
  const [departureCoords, setDepartureCoords] = useState(null)

  useEffect(() => {
    const rawDep = String(form.departure || '').trim()
    if (rawDep.length < 2) return undefined

    const controller = new AbortController()
    const timer = setTimeout(() => {
      geocodeDestination(rawDep, { signal: controller.signal })
        .then((loc) => {
          if (controller.signal.aborted) return
          setDepartureCoords(loc?.status === 'found' ? loc : null)
        })
        .catch(() => {
          if (!controller.signal.aborted) setDepartureCoords(null)
        })
    }, 400)

    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [form.departure])

  const destinationCoords =
    intel?.status === 'ready' && intel?.location?.latitude ? intel.location : null
  const isExactDistance = Boolean(
    departureCoords?.latitude && destinationCoords?.latitude,
  )
  const [roadRoute, setRoadRoute] = useState(null)

  const haversineDistanceKm = estimateRouteDistanceKm({
    departure: form.departure,
    destination: form.destination,
    departureCoords,
    destinationCoords,
  })
  const routeDistanceKm = roadRoute?.distanceKm || haversineDistanceKm

  useEffect(() => {
    if (!departureCoords || !destinationCoords) {
      return undefined
    }
    const controller = new AbortController()
    fetchRoadRoute(departureCoords, destinationCoords, {
      signal: controller.signal,
    }).then((result) => {
      if (!controller.signal.aborted) {
        setRoadRoute(result)
      }
    })
    return () => controller.abort()
  }, [departureCoords, destinationCoords])

  const days = calculateTripDays(form.startDate, form.endDate)
  const nights = calculateTripNights(form.startDate, form.endDate)

  const liveBudget = computeLivePlannerBudget({
    form,
    routeDistanceKm,
    destinationCountryCode: destinationCoords?.countryCode || '',
    days,
    nights,
  })

  const automaticBudget = Math.max(5000, liveBudget.estimatedTotalINR)

  if (form.budgetMode === 'auto' && form.budget !== automaticBudget) {
    setForm({
      ...form,
      originalTargetBudget: form.originalTargetBudget ?? form.budget,
      budget: automaticBudget,
    })
  }

  const applyDestinationContext = (nextForm, matchedPreset) => {
    if (preferencesCustomized) return nextForm

    if (matchedPreset) {
      return {
        ...nextForm,
        interests: [...matchedPreset.interests],
        accommodation: matchedPreset.accommodation,
        transport: matchedPreset.transport,
      }
    }

    return {
      ...nextForm,
      interests: [...NEUTRAL_PLANNER_DEFAULTS.interests],
      accommodation: NEUTRAL_PLANNER_DEFAULTS.accommodation,
      transport: NEUTRAL_PLANNER_DEFAULTS.transport,
    }
  }

  const updateForm = (updatedForm, { syncPrompt = true, presetOverride } = {}) => {
    setForm(updatedForm)
    setApiError('')

    if (syncPrompt) {
      setPrompt(buildPromptFromParams(updatedForm))
    }

    const matched =
      presetOverride !== undefined
        ? presetOverride
        : findSupportedDestination('', updatedForm.destination)

    setActivePresetId(matched?.id || '')
  }

  const syncFormWithLiveEstimate = (candidateForm, { syncPrompt = true, presetOverride } = {}) => {
    const nextDays = calculateTripDays(candidateForm.startDate, candidateForm.endDate)
    const nextNights = calculateTripNights(candidateForm.startDate, candidateForm.endDate)
    const nextEstimate = computeLivePlannerBudget({
      form: candidateForm,
      routeDistanceKm,
      destinationCountryCode: destinationCoords?.countryCode || '',
      days: nextDays,
      nights: nextNights,
    })
    const originalTarget =
      candidateForm.originalTargetBudget ?? candidateForm.budget
    updateForm(
      {
        ...candidateForm,
        originalTargetBudget: originalTarget,
        budgetMode: 'auto',
        budget: nextEstimate.estimatedTotalINR,
      },
      { syncPrompt, presetOverride },
    )
  }

  const handleFieldChange = (field, value) => {
    touchedFieldsRef.current.add(field)
    let updatedForm = {
      ...form,
      originalTargetBudget: form.originalTargetBudget ?? form.budget,
      [field]: value,
    }

    if (field === 'budget') {
      updatedForm.budgetMode = 'manual'
      updatedForm.originalTargetBudget = Number(value)
      updateForm(updatedForm)
      setErrors((previous) => ({ ...previous, budget: '' }))
      return
    }

    if (field === 'startDate' && value) {
      if (!updatedForm.endDate || updatedForm.endDate < value) {
        updatedForm.endDate = addDaysISO(value, 1)
      }
    }

    if (field === 'accommodation' || field === 'transport') {
      setPreferencesCustomized(true)
    }

    const matched = findSupportedDestination('', updatedForm.destination)
    if (field === 'destination') {
      updatedForm = applyDestinationContext(updatedForm, matched)
      const nextDestKey = buildDestinationChoiceKey(updatedForm.destination)
      if (
        updatedForm.selectedExploreChoices &&
        updatedForm.selectedExploreChoices.destinationKey !== nextDestKey
      ) {
        // Reset stale destination-specific attraction selections while preserving generic food tiers
        const foodPrefs = updatedForm.selectedExploreChoices.foodPreferences || []
        updatedForm.selectedExploreChoices =
          foodPrefs.length > 0
            ? { destinationKey: nextDestKey, attractions: [], foodPreferences: foodPrefs }
            : null
        updatedForm.interests = buildInterestsFromExploreFood({
          attractions: [],
          foodPreferences: foodPrefs,
        })
      }
    }

    if (field === 'departure' || field === 'destination') {
      const nextRouteKey = buildTransportRouteKey(
        updatedForm.departure,
        updatedForm.destination,
      )
      if (
        updatedForm.selectedTransportOption &&
        updatedForm.selectedTransportOption.routeKey !== nextRouteKey
      ) {
        updatedForm.transport =
          updatedForm.selectedTransportOption.modeValue || 'AI Recommended'
        updatedForm.selectedTransportOption = null
      }
    }

    syncFormWithLiveEstimate(updatedForm, { presetOverride: matched })

    setErrors((previous) => ({
      ...previous,
      [field]: '',
      ...(field === 'startDate' ? { endDate: '' } : {}),
    }))
  }

  const handleSelectTransportCard = (card) => {
    touchedFieldsRef.current.add('transport')
    setPreferencesCustomized(true)

    if (!card) {
      syncFormWithLiveEstimate({
        ...form,
        originalTargetBudget: form.originalTargetBudget ?? form.budget,
        transport: 'AI Recommended',
        selectedTransportOption: null,
      })
      return
    }

    const routeKey = buildTransportRouteKey(form.departure, form.destination)
    syncFormWithLiveEstimate({
      ...form,
      originalTargetBudget: form.originalTargetBudget ?? form.budget,
      transport: card.transportLabel,
      selectedTransportOption: {
        id: card.id,
        tabId: card.tabId,
        title: card.title,
        tier: card.tier,
        modeValue: card.modeValue,
        transportLabel: card.transportLabel,
        pricingBasis: card.pricingBasis,
        isLiveOffer: Boolean(card.isLiveOffer),
        totalPriceINR: card.isLiveOffer ? card.totalPriceINR : null,
        airlines: card.isLiveOffer ? card.airlines || [] : undefined,
        stops: card.isLiveOffer ? card.stops ?? 0 : undefined,
        durationMinutes: card.isLiveOffer ? card.durationMinutes ?? 0 : undefined,
        carryOnIncluded: card.isLiveOffer ? Boolean(card.carryOnIncluded) : undefined,
        legs: card.isLiveOffer ? card.legs || [] : undefined,
        bookingUrl: card.isLiveOffer ? card.bookingUrl || '' : undefined,
        observedAt: card.isLiveOffer ? card.observedAt || '' : undefined,
        ttlSeconds: card.isLiveOffer ? card.ttlSeconds ?? 1800 : undefined,
        isLive: card.isLiveOffer ? Boolean(card.isLive) : undefined,
        cached: card.isLiveOffer ? Boolean(card.cached) : undefined,
        routeKey,
      },
    })
  }

  const handleSelectStayCard = (stayOption) => {
    touchedFieldsRef.current.add('accommodation')
    if (!stayOption) {
      syncFormWithLiveEstimate({
        ...form,
        originalTargetBudget: form.originalTargetBudget ?? form.budget,
        accommodation: 'AI Recommended',
        selectedStayOption: null,
      })
      return
    }

    syncFormWithLiveEstimate({
      ...form,
      originalTargetBudget: form.originalTargetBudget ?? form.budget,
      accommodation: stayOption.name || 'AI Recommended',
      selectedStayOption: stayOption.isLiveOffer
        ? {
            id: stayOption.id,
            name: stayOption.name,
            isLiveOffer: true,
            totalPriceINR: stayOption.totalPriceINR ?? null,
            pricePerNightINR: stayOption.pricePerNightINR ?? null,
            address: stayOption.address || '',
            stars: stayOption.stars ?? null,
            rating: stayOption.rating ?? null,
            freeCancellation: Boolean(stayOption.freeCancellation),
            imageUrl: stayOption.imageUrl || '',
            bookingUrl: stayOption.bookingUrl || '',
            observedAt: stayOption.observedAt || '',
            ttlSeconds: stayOption.ttlSeconds ?? 3600,
            isLive: Boolean(stayOption.isLive),
            cached: Boolean(stayOption.cached),
            searchKey: stayOption.searchKey || '',
          }
        : null,
    })
  }

  const handleTravellersDelta = (delta) => {
    syncFormWithLiveEstimate({
      ...form,
      originalTargetBudget: form.originalTargetBudget ?? form.budget,
      travellers: Math.max(1, Math.min(12, form.travellers + delta)),
    })
  }

  const handleToggleAttraction = (title) => {
    touchedFieldsRef.current.add('interests')
    setPreferencesCustomized(true)
    const destKey = buildDestinationChoiceKey(form.destination)
    const currentAttractions = form.selectedExploreChoices?.attractions || []
    const currentFoods = form.selectedExploreChoices?.foodPreferences || []
    const nextAttractions = currentAttractions.includes(title)
      ? currentAttractions.filter((item) => item !== title)
      : [...currentAttractions, title]

    syncFormWithLiveEstimate({
      ...form,
      originalTargetBudget: form.originalTargetBudget ?? form.budget,
      selectedExploreChoices: {
        destinationKey: destKey,
        attractions: nextAttractions,
        foodPreferences: currentFoods,
      },
      interests: buildInterestsFromExploreFood({
        attractions: nextAttractions,
        foodPreferences: currentFoods,
      }),
    })
  }

  const handleToggleFoodPreference = (name) => {
    touchedFieldsRef.current.add('interests')
    setPreferencesCustomized(true)
    const destKey = buildDestinationChoiceKey(form.destination)
    const currentAttractions = form.selectedExploreChoices?.attractions || []
    const currentFoods = form.selectedExploreChoices?.foodPreferences || []
    const nextFoods = currentFoods.includes(name)
      ? currentFoods.filter((item) => item !== name)
      : [...currentFoods, name]

    syncFormWithLiveEstimate({
      ...form,
      originalTargetBudget: form.originalTargetBudget ?? form.budget,
      selectedExploreChoices: {
        destinationKey: destKey,
        attractions: currentAttractions,
        foodPreferences: nextFoods,
      },
      interests: buildInterestsFromExploreFood({
        attractions: currentAttractions,
        foodPreferences: nextFoods,
      }),
    })
  }

  const handleResetExploreFood = () => {
    touchedFieldsRef.current.add('interests')
    setPreferencesCustomized(true)
    syncFormWithLiveEstimate({
      ...form,
      originalTargetBudget: form.originalTargetBudget ?? form.budget,
      selectedExploreChoices: null,
      interests: [],
    })
  }

  const validateForm = () => {
    const nextErrors = {}
    const today = getTodayISO()

    if (!form.departure.trim()) {
      nextErrors.departure = 'Departure location is required.'
    }

    if (!form.destination.trim()) {
      nextErrors.destination = 'Destination is required.'
    }

    if (!form.startDate) {
      nextErrors.startDate = 'Select a departure date.'
    } else if (form.startDate < today) {
      nextErrors.startDate = 'Departure cannot be in the past.'
    }

    if (!form.endDate) {
      nextErrors.endDate = 'Select a return date.'
    } else if (form.endDate < today) {
      nextErrors.endDate = 'Return date cannot be in the past.'
    } else if (form.endDate < form.startDate) {
      nextErrors.endDate = 'Return date must not precede departure.'
    } else if (calculateTripDays(form.startDate, form.endDate) > 14) {
      nextErrors.endDate = 'Trip duration is limited to 14 calendar days.'
    }

    if (!Number.isFinite(Number(form.budget)) ||
        Number(form.budget) < 5000 ||
        Number(form.budget) > 1000000) {
      nextErrors.budget = 'Supported trip budget is INR 5,000 to 10,00,000.'
    }

    setErrors(nextErrors)
    return Object.keys(nextErrors).length === 0
  }

  const runTripGeneration = async (overrideForm = null) => {
    if (isGeneratingRef.current) return

    const activeForm = overrideForm || form
    if (!overrideForm && !validateForm()) {
      return
    }

    const formattedDestination = formatDestinationName(activeForm.destination)
    const formattedDeparture = formatDestinationName(activeForm.departure)
    const normalizedForm = {
      ...activeForm,
      plannerBudgetEstimate: Object.fromEntries(
        liveBudget.categories.map((item) => [item.key, item.midINR])
      ),
      destination: formattedDestination,
      departure: formattedDeparture,
    }
    const normalizedPrompt = buildPromptFromParams(normalizedForm)

    setForm(normalizedForm)
    setPrompt(normalizedPrompt)

    const requestPayload = buildPlannerRequestPayload(
      normalizedPrompt,
      normalizedForm,
      isAuthenticated ? profileContext : null,
    )
    const requestSignature = JSON.stringify(requestPayload)

    isGeneratingRef.current = true
    abortControllerRef.current?.abort()
    const controller = new AbortController()
    abortControllerRef.current = controller

    setIsGenerating(true)
    setApiError('')

    try {
      const response = await generateTripItinerary(requestPayload, {
        signal: controller.signal,
      })

      savePlannerSession({
        form: normalizedForm,
        prompt: normalizedPrompt,
        activePresetId,
        generatedResult: response,
        generatedSignature: requestSignature,
        ownerUserId: user?.id || '',
        profileContext: isAuthenticated ? profileContext : null,
      })

      navigate('/itinerary', {
        state: {
          fromPlanner: true,
        },
      })
    } catch (err) {
      if (err?.name === 'AbortError') return
      const msg =
        err?.message || 'Unable to generate itinerary right now. Please try again.'
      setApiError(msg)
    } finally {
      isGeneratingRef.current = false
      setIsGenerating(false)
    }
  }

  const handleGenerateTrip = (event) => {
    event.preventDefault()
    runTripGeneration()
  }

  return (
    <WorkspaceLayout>
      <div className="flex flex-col gap-4">
        {/* Compact Workspace Header */}
        <header className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 pb-3 border-b border-dark-outline-variant">
          <div className="flex flex-col gap-1">
            <div className="inline-flex items-center gap-2 self-start">
              <span className="w-2 h-2 rounded-full bg-dark-accent" aria-hidden="true" />
              <span className="font-mono text-label-sm text-dark-accent uppercase">
                Agentic Trip Workspace
              </span>
            </div>
            <h1 className="font-display text-display-md-mobile md:text-[34px] md:leading-[1.12] text-dark-on-surface text-balance">
              Plan your next journey.
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto shrink-0">
            {isAuthenticated && preferencesApplied && (
              <span className="font-label text-label-sm px-3 py-1 rounded-full bg-dark-accent-container/60 border border-dark-accent/35 text-dark-accent whitespace-nowrap inline-flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
                Personalised using your travel preferences
              </span>
            )}
            <span className="font-mono text-label-sm px-3 py-1 rounded-full bg-dark-surface-card border border-dark-outline-variant text-dark-on-surface-variant whitespace-nowrap">
              INR · Gemini AI
            </span>
          </div>
        </header>

        {/* Compact Loading Banner */}
        {isGenerating && (
          <div
            role="status"
            className="p-3.5 rounded-lg bg-dark-accent-container/70 border border-dark-accent/40 flex items-center gap-3"
          >
            <Loader2
              className="w-5 h-5 text-dark-accent animate-spin shrink-0"
              aria-hidden="true"
            />
            <div className="flex flex-col">
              <span className="font-label text-label-lg text-dark-on-surface">
                Generating your {days}-day {form.destination} itinerary with Gemini AI…
              </span>
              <span className="font-body text-body-sm text-dark-on-surface-variant">
                Building day-by-day plans, stays, transit options, and an INR budget breakdown. You&apos;ll be taken to your itinerary dashboard automatically.
              </span>
            </div>
          </div>
        )}

        {/* API Error Banner with Retry */}
        {apiError && (
          <div
            role="alert"
            className="p-3.5 rounded-lg bg-dark-warning-container/80 border border-dark-warning/40 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
          >
            <div className="flex items-start gap-2.5 text-dark-warning">
              <AlertCircle className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-label-md">
                  Could not generate itinerary
                </span>
                <span className="font-body text-body-sm text-dark-on-surface-variant">
                  {apiError}
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={isGenerating}
              onClick={() => runTripGeneration()}
              className="self-start sm:self-auto px-4 py-2 rounded-full bg-dark-accent text-dark-on-accent hover:bg-dark-on-surface disabled:opacity-60 transition-colors inline-flex items-center gap-2 shrink-0"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span className="font-label text-label-md">Retry</span>
            </button>
          </div>
        )}

        {/* Compact 12-Column Split Workspace */}
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
          {/* Left 7 Cols: Trip Essentials, Stacked Preferences, Budget & Generate */}
          <div className="xl:col-span-7 flex flex-col gap-4">
            <TripParametersForm
              form={form}
              errors={errors}
              isGenerating={isGenerating}
              routeDistanceKm={routeDistanceKm}
              roadRoute={roadRoute}
              isExactDistance={isExactDistance}
              destinationCountryCode={destinationCoords?.countryCode || ''}
              destinationPreviewImage={preview.image || ''}
              liveBudget={liveBudget}
              onFieldChange={handleFieldChange}
              onSelectTransportCard={handleSelectTransportCard}
              onSelectStayCard={handleSelectStayCard}
              onToggleAttraction={handleToggleAttraction}
              onToggleFoodPreference={handleToggleFoodPreference}
              onResetExploreFood={handleResetExploreFood}
              onTravellersDelta={handleTravellersDelta}
              onSubmit={handleGenerateTrip}
            />
          </div>

          {/* Right 5 Cols: Compact Destination Preview + Live Weather + Trip Summary */}
          <div className="xl:col-span-5 flex flex-col gap-4">
            <DestinationPreviewCard preview={preview} />

            <WeatherSummaryCard intel={intel} mode="compact" />

            <section
              aria-label="Trip summary"
              className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-4 shadow-lg flex flex-col gap-3"
            >
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-dark-outline-variant">
                <span className="font-headline text-title-lg text-dark-on-surface">
                  Trip Summary
                </span>
                <span className="inline-flex items-center gap-1.5 font-mono text-label-sm text-dark-accent">
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  Synced
                </span>
              </div>

              <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-body-sm">
                <div className="flex flex-col">
                  <dt className="text-dark-on-surface-variant">Route</dt>
                  <dd className="font-label text-dark-on-surface truncate">
                    {formatDestinationName(form.departure) || '—'} →{' '}
                    {formatDestinationName(form.destination) || '—'}
                  </dd>
                </div>

                <div className="flex flex-col">
                  <dt className="text-dark-on-surface-variant">Duration</dt>
                  <dd className="font-mono text-dark-on-surface tabular-nums">
                    {days} {days === 1 ? 'Day' : 'Days'} · {nights}{' '}
                    {nights === 1 ? 'Night' : 'Nights'}
                  </dd>
                </div>

                <div className="flex flex-col">
                  <dt className="text-dark-on-surface-variant">Dates</dt>
                  <dd className="font-body text-dark-on-surface truncate">
                    {formatDateRangeLabel(form.startDate, form.endDate)}
                  </dd>
                </div>

                <div className="flex flex-col">
                  <dt className="text-dark-on-surface-variant">
                    Budget &amp; Group
                  </dt>
                  <dd className="font-mono text-dark-accent tabular-nums">
                    {formatINR(form.budget)} · {form.travellers}{' '}
                    {form.travellers === 1 ? 'Adult' : 'Adults'}
                  </dd>
                </div>

                <div className="col-span-2 flex flex-col pt-1 border-t border-dark-outline-variant">
                  <dt className="text-dark-on-surface-variant">Preferences</dt>
                  <dd className="font-body text-dark-on-surface truncate">
                    {form.accommodation} · {form.transport}
                    {form.interests.length > 0
                      ? ` · ${form.interests.join(', ')}`
                      : ' · Interests: AI Recommended'}
                  </dd>
                </div>
              </dl>
            </section>
          </div>
        </div>
      </div>
    </WorkspaceLayout>
  )
}

/**
 * AI Trip Planner page.
 */
export function AiTripPlannerPage() {
  const location = useLocation()
  const { user, loading: authLoading } = useAuth()

  if (authLoading) {
    return (
      <WorkspaceLayout>
        <div className="py-12 flex items-center gap-3 text-dark-on-surface-variant">
          <Loader2 className="w-5 h-5 animate-spin text-dark-accent" aria-hidden="true" />
          <span className="font-body text-body-md">Loading planner…</span>
        </div>
      </WorkspaceLayout>
    )
  }

  const currentUserId = user?.id || ''
  const initial = buildInitialState(location.state, currentUserId)

  return (
    <AiTripPlannerWorkspace
      key={`${location.key}:${currentUserId || 'guest'}`}
      initial={initial}
    />
  )
}



