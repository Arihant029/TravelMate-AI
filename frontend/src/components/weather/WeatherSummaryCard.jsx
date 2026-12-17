import {
  Cloud,
  CloudFog,
  CloudLightning,
  CloudRain,
  CloudSun,
  Droplets,
  Loader2,
  RefreshCw,
  Snowflake,
  Sun,
  Wind,
} from 'lucide-react'
import { matchTravelDateForecasts } from '../../services/weatherService'

const ICON_MAP = {
  sun: Sun,
  'cloud-sun': CloudSun,
  cloud: Cloud,
  'cloud-rain': CloudRain,
  'cloud-lightning': CloudLightning,
  snowflake: Snowflake,
  'cloud-fog': CloudFog,
}

function WeatherGlyph({ icon, className = 'w-4 h-4 text-dark-accent' }) {
  const Icon = ICON_MAP[icon] || CloudSun
  return <Icon className={className} aria-hidden="true" />
}

/**
 * Compact live Open-Meteo weather widget for both the Planner and Itinerary Overview.
 */
export function WeatherSummaryCard({
  intel,
  startDate,
  endDate,
  mode = 'compact', // 'compact' | 'overview'
}) {
  if (intel.status === 'idle') return null

  if (intel.status === 'loading') {
    return (
      <div className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-3.5 flex items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-dark-on-surface-variant">
          <Loader2
            className="w-4 h-4 text-dark-accent animate-spin shrink-0"
            aria-hidden="true"
          />
          <span className="font-body text-body-sm">
            Loading live weather from Open-Meteo…
          </span>
        </div>
        <span className="font-mono text-label-sm text-dark-accent">Open-Meteo</span>
      </div>
    )
  }

  if (intel.status === 'not_found' || intel.status === 'error') {
    return (
      <div className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-3.5 flex items-center justify-between gap-3">
        <span className="font-body text-body-sm text-dark-on-surface-variant">
          {intel.status === 'not_found'
            ? 'Live weather unavailable — destination coordinates could not be resolved.'
            : 'Live weather unavailable right now.'}
        </span>
        {intel.status === 'error' && (
          <button
            type="button"
            onClick={intel.retry}
            className="px-3 py-1 rounded-full bg-dark-surface-secondary hover:bg-dark-accent hover:text-dark-on-accent text-dark-on-surface transition-colors inline-flex items-center gap-1.5 shrink-0"
          >
            <RefreshCw className="w-3 h-3" aria-hidden="true" />
            <span className="font-label text-label-sm">Retry</span>
          </button>
        )}
      </div>
    )
  }

  const { weather, location } = intel
  if (!weather?.current) return null

  const { current } = weather
  const dateForecast =
    mode === 'overview' && startDate && endDate
      ? matchTravelDateForecasts(weather, startDate, endDate)
      : null

  return (
    <section
      aria-label="Live destination weather"
      className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-4 shadow-md flex flex-col gap-3"
    >
      {/* Top Row: Current Conditions + Open-Meteo Attribution */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="w-8 h-8 rounded-sm bg-dark-accent-container border border-dark-accent/35 flex items-center justify-center shrink-0">
            <WeatherGlyph icon={current.icon} className="w-4 h-4 text-dark-accent" />
          </div>
          <div className="flex flex-col min-w-0">
            <div className="flex items-baseline gap-2">
              <span className="font-mono text-title-lg text-dark-on-surface tabular-nums">
                {current.temperature !== null ? `${current.temperature}°C` : '—'}
              </span>
              <span className="font-label text-label-md text-dark-on-surface truncate">
                {current.condition}
              </span>
            </div>
            <span className="font-body text-body-sm text-dark-on-surface-variant leading-snug break-words">
              {location?.isRepresentative
                ? `Representative city: ${location.representativeCity || location.name} (for ${location.regionLabel})`
                : `Current in ${location?.name || 'Destination'}${
                    location?.country ? `, ${location.country}` : ''
                  }`}
              {weather.localTime ? ` · Local ${weather.localTime}` : ''}
            </span>
          </div>
        </div>

        <span className="font-mono text-label-sm px-2.5 py-0.5 rounded-full bg-dark-surface border border-dark-outline-variant text-dark-accent shrink-0">
          Open-Meteo
        </span>
      </div>

      {/* Compact Metrics Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-2 border-t border-dark-outline-variant text-body-sm">
        <div className="flex flex-col">
          <span className="text-dark-on-surface-variant">Feels Like</span>
          <span className="font-mono text-dark-on-surface tabular-nums">
            {current.feelsLike !== null ? `${current.feelsLike}°C` : '—'}
          </span>
        </div>

        <div className="flex flex-col">
          <span className="text-dark-on-surface-variant">Today Min/Max</span>
          <span className="font-mono text-dark-on-surface tabular-nums">
            {current.todayMin !== null && current.todayMax !== null
              ? `${current.todayMin}° / ${current.todayMax}°C`
              : '—'}
          </span>
        </div>

        <div className="flex flex-col">
          <span className="text-dark-on-surface-variant inline-flex items-center gap-1">
            <Droplets className="w-3 h-3 text-dark-accent" aria-hidden="true" />
            Precip
          </span>
          <span className="font-mono text-dark-on-surface tabular-nums">
            {current.todayPrecipProb !== null
              ? `${current.todayPrecipProb}%`
              : '—'}
          </span>
        </div>

        <div className="flex flex-col">
          <span className="text-dark-on-surface-variant inline-flex items-center gap-1">
            <Wind className="w-3 h-3 text-dark-accent" aria-hidden="true" />
            Wind
          </span>
          <span className="font-mono text-dark-on-surface tabular-nums">
            {current.windSpeedKmh !== null
              ? `${current.windSpeedKmh} km/h`
              : '—'}
          </span>
        </div>
      </div>

      {/* Overview Mode: Matched Travel-Date Forecast */}
      {dateForecast && (
        <div className="pt-2.5 border-t border-dark-outline-variant flex flex-col gap-2">
          <span className="font-label text-label-sm text-dark-accent uppercase">
            Travel-Date Forecast ({startDate} → {endDate})
          </span>

          {dateForecast.matchedDays.length > 0 && (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {dateForecast.matchedDays.slice(0, 8).map((day) => (
                <div
                  key={day.date}
                  className="p-2.5 rounded-sm bg-dark-surface border border-dark-outline-variant flex flex-col gap-1"
                >
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-mono text-label-sm text-dark-on-surface">
                      {day.date.slice(5)}
                    </span>
                    <WeatherGlyph icon={day.icon} className="w-3.5 h-3.5 text-dark-accent" />
                  </div>
                  <span className="font-mono text-body-sm text-dark-on-surface tabular-nums">
                    {day.tempMin}° / {day.tempMax}°C
                  </span>
                  <span className="font-body text-body-sm text-dark-on-surface-variant leading-snug break-words">
                    {day.precipitationProb !== null
                      ? `${day.precipitationProb}% rain`
                      : day.condition}
                  </span>
                </div>
              ))}
            </div>
          )}

          {dateForecast.message && (
            <p className="font-body text-body-sm text-dark-on-surface-variant">
              {dateForecast.message}
            </p>
          )}
        </div>
      )}
    </section>
  )
}
