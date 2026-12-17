/**
 * Live weather service backed by Open-Meteo (no API key required).
 * - Fetches current weather and up to 16 days of daily forecasts.
 * - Matches travel dates strictly against available forecast dates; never
 *   presents current weather as future travel-date weather.
 * - Caches responses in memory and sessionStorage for 15 minutes.
 */

const WEATHER_CACHE_PREFIX = 'tm_weather_v2:'
const CACHE_TTL_MS = 15 * 60 * 1000
const weatherMemoryCache = new Map()

export function describeWmoCode(code) {
  const c = Number(code)
  if (c === 0) return { label: 'Clear sky', icon: 'sun' }
  if (c === 1 || c === 2) return { label: 'Partly cloudy', icon: 'cloud-sun' }
  if (c === 3) return { label: 'Overcast', icon: 'cloud' }
  if (c === 45 || c === 48) return { label: 'Foggy', icon: 'cloud-fog' }
  if (c >= 51 && c <= 57) return { label: 'Drizzle', icon: 'cloud-rain' }
  if ((c >= 61 && c <= 67) || (c >= 80 && c <= 82)) {
    return { label: 'Rain showers', icon: 'cloud-rain' }
  }
  if ((c >= 71 && c <= 77) || c === 85 || c === 86) {
    return { label: 'Snowfall', icon: 'snowflake' }
  }
  if (c >= 95 && c <= 99) return { label: 'Thunderstorm', icon: 'cloud-lightning' }
  return { label: 'Variable conditions', icon: 'cloud-sun' }
}

export function formatLocalTime(timezone) {
  if (!timezone) return ''
  try {
    return new Intl.DateTimeFormat('en-IN', {
      timeZone: timezone,
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    }).format(new Date())
  } catch {
    return ''
  }
}

function readWeatherCache(key) {
  const now = Date.now()
  if (weatherMemoryCache.has(key)) {
    const entry = weatherMemoryCache.get(key)
    if (now - entry.cachedAt < CACHE_TTL_MS) return entry.data
    weatherMemoryCache.delete(key)
  }
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return null
    const raw = window.sessionStorage.getItem(`${WEATHER_CACHE_PREFIX}${key}`)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (now - parsed.cachedAt < CACHE_TTL_MS) {
      weatherMemoryCache.set(key, parsed)
      return parsed.data
    }
    window.sessionStorage.removeItem(`${WEATHER_CACHE_PREFIX}${key}`)
    return null
  } catch {
    return null
  }
}

function writeWeatherCache(key, data) {
  const entry = { cachedAt: Date.now(), data }
  weatherMemoryCache.set(key, entry)
  try {
    if (typeof window === 'undefined' || !window.sessionStorage) return
    window.sessionStorage.setItem(
      `${WEATHER_CACHE_PREFIX}${key}`,
      JSON.stringify(entry),
    )
  } catch {
    // Ignore storage quota errors
  }
}

/**
 * Fetches current conditions and 16-day daily forecast from Open-Meteo.
 */
export async function fetchDestinationWeather(latitude, longitude, { signal } = {}) {
  const lat = Number(latitude)
  const lon = Number(longitude)
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    throw new Error('Valid coordinates are required for weather lookup.')
  }

  const cacheKey = `${lat.toFixed(3)},${lon.toFixed(3)}`
  const cached = readWeatherCache(cacheKey)
  if (cached) return cached

  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&temperature_unit=celsius&wind_speed_unit=kmh&timezone=auto&forecast_days=16`

  const res = await fetch(url, { signal })
  if (!res.ok) {
    throw new Error(`Open-Meteo request failed (${res.status})`)
  }

  const raw = await res.json()
  const currentRaw = raw?.current || {}
  const dailyRaw = raw?.daily || {}

  const times = Array.isArray(dailyRaw.time) ? dailyRaw.time : []
  const daily = times.map((date, idx) => {
    const code = dailyRaw.weather_code?.[idx]
    const wmo = describeWmoCode(code)
    return {
      date,
      weatherCode: code,
      condition: wmo.label,
      icon: wmo.icon,
      tempMax:
        typeof dailyRaw.temperature_2m_max?.[idx] === 'number'
          ? Math.round(dailyRaw.temperature_2m_max[idx])
          : null,
      tempMin:
        typeof dailyRaw.temperature_2m_min?.[idx] === 'number'
          ? Math.round(dailyRaw.temperature_2m_min[idx])
          : null,
      precipitationProb:
        typeof dailyRaw.precipitation_probability_max?.[idx] === 'number'
          ? Math.round(dailyRaw.precipitation_probability_max[idx])
          : null,
    }
  })

  const currentWmo = describeWmoCode(currentRaw.weather_code)
  const todayForecast = daily[0] || null

  const normalized = {
    provider: 'Open-Meteo',
    timezone: raw?.timezone || 'UTC',
    localTime: formatLocalTime(raw?.timezone),
    current: {
      temperature:
        typeof currentRaw.temperature_2m === 'number'
          ? Math.round(currentRaw.temperature_2m)
          : null,
      feelsLike:
        typeof currentRaw.apparent_temperature === 'number'
          ? Math.round(currentRaw.apparent_temperature)
          : null,
      windSpeedKmh:
        typeof currentRaw.wind_speed_10m === 'number'
          ? Math.round(currentRaw.wind_speed_10m)
          : null,
      weatherCode: currentRaw.weather_code,
      condition: currentWmo.label,
      icon: currentWmo.icon,
      todayMin: todayForecast?.tempMin ?? null,
      todayMax: todayForecast?.tempMax ?? null,
      todayPrecipProb: todayForecast?.precipitationProb ?? null,
    },
    daily,
    forecastRange: {
      startDate: times[0] || null,
      endDate: times[times.length - 1] || null,
    },
  }

  writeWeatherCache(cacheKey, normalized)
  return normalized
}

/**
 * Matches Open-Meteo daily forecasts against the user's selected travel dates.
 * Explicitly flags out-of-range dates rather than substituting current weather.
 */
export function matchTravelDateForecasts(weatherData, startDate, endDate) {
  if (!weatherData || !Array.isArray(weatherData.daily) || !startDate || !endDate) {
    return {
      coverage: 'unavailable',
      matchedDays: [],
      message: 'Travel-date forecast data is currently unavailable.',
    }
  }

  const matchedDays = weatherData.daily.filter(
    (day) => day.date >= startDate && day.date <= endDate,
  )

  if (matchedDays.length === 0) {
    return {
      coverage: 'out_of_range',
      matchedDays: [],
      message: `Your selected dates (${startDate} to ${endDate}) fall outside Open-Meteo's 16-day forecast window (${weatherData.forecastRange?.startDate} to ${weatherData.forecastRange?.endDate}). Reliable date-specific forecasts are not yet available.`,
    }
  }

  const [sy, sm, sd] = startDate.split('-').map(Number)
  const [ey, em, ed] = endDate.split('-').map(Number)
  const totalRequestedDays =
    Math.max(
      0,
      Math.round(
        (new Date(ey, em - 1, ed).getTime() -
          new Date(sy, sm - 1, sd).getTime()) /
          86400000,
      ),
    ) + 1

  const coverage = matchedDays.length >= totalRequestedDays ? 'full' : 'partial'

  return {
    coverage,
    matchedDays,
    message:
      coverage === 'partial'
        ? `Showing Open-Meteo forecasts for ${matchedDays.length} of ${totalRequestedDays} trip days within the 16-day window; remaining dates are not yet available.`
        : '',
  }
}

/**
 * Deterministic rule-based weather-aware travel recommendations.
 * Uses only validated Open-Meteo travel-date forecasts (never current weather
 * as a future forecast) and never triggers Gemini API requests.
 */
export function deriveWeatherAdvisories(matchedDays) {
  if (!Array.isArray(matchedDays) || matchedDays.length === 0) {
    return []
  }

  const advisories = []
  const maxPrecip = Math.max(
    ...matchedDays.map((d) =>
      typeof d.precipitationProb === 'number' ? d.precipitationProb : 0,
    ),
  )
  const maxTemp = Math.max(
    ...matchedDays.map((d) =>
      typeof d.tempMax === 'number' ? d.tempMax : -Infinity,
    ),
  )
  const minTemp = Math.min(
    ...matchedDays.map((d) =>
      typeof d.tempMin === 'number' ? d.tempMin : Infinity,
    ),
  )
  const hasStormOrHeavyRain = matchedDays.some((d) => Number(d.weatherCode) >= 61)

  if (maxPrecip >= 50 || hasStormOrHeavyRain) {
    advisories.push({
      id: 'rain',
      icon: 'rain',
      title: 'Rain likely on travel dates',
      detail: `Forecast precipitation peaks around ${maxPrecip}%. Pack a compact umbrella or rain shell and keep indoor museums/cafés ready as backups.`,
    })
  }

  if (maxTemp >= 33) {
    advisories.push({
      id: 'heat',
      icon: 'heat',
      title: 'Warm daytime highs',
      detail: `Daytime highs reach ~${maxTemp}°C. Carry water, use sun protection, and schedule outdoor walks before 10:30 AM or after 4:30 PM.`,
    })
  }

  if (minTemp <= 10) {
    advisories.push({
      id: 'cold',
      icon: 'cold',
      title: 'Chilly mornings & evenings',
      detail: `Overnight lows dip to ~${minTemp}°C. Pack warm insulating layers for early-morning and evening outings.`,
    })
  }

  if (advisories.length === 0) {
    advisories.push({
      id: 'mild',
      icon: 'mild',
      title: 'Favourable forecast window',
      detail:
        'No extreme rain, heat, or cold alerts in the current Open-Meteo travel-date window. Check again 48 hours before departure.',
    })
  }

  return advisories
}
