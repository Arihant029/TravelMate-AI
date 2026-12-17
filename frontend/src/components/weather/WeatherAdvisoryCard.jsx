import { CloudRain, Snowflake, Sun, Umbrella, Wind } from 'lucide-react'
import {
  deriveWeatherAdvisories,
  matchTravelDateForecasts,
} from '../../services/weatherService.js'

const ADVISORY_ICONS = {
  rain: Umbrella,
  heat: Sun,
  cold: Snowflake,
  mild: Wind,
}

export function WeatherAdvisoryCard({ intel, startDate, endDate }) {
  if (intel?.status !== 'ready' || !intel.weather) return null

  const forecast = matchTravelDateForecasts(intel.weather, startDate, endDate)
  if (forecast.matchedDays.length === 0) return null

  const advisories = deriveWeatherAdvisories(forecast.matchedDays)

  return (
    <section
      aria-label="Weather-aware travel preparation"
      className="rounded-lg bg-dark-surface-card border border-dark-outline-variant p-4 flex flex-col gap-2.5"
    >
      <div className="flex items-center justify-between gap-2">
        <span className="font-label text-label-md text-dark-accent inline-flex items-center gap-1.5">
          <CloudRain className="w-4 h-4" aria-hidden="true" />
          Weather-Aware Preparation Tips
        </span>
        <span className="font-mono text-label-sm text-dark-on-surface-variant">
          Rule-based · Open-Meteo
        </span>
      </div>

      <div className="flex flex-col gap-2">
        {advisories.map((item) => {
          const Icon = ADVISORY_ICONS[item.icon] || Wind
          return (
            <div
              key={item.id}
              className="p-3 rounded-md bg-dark-surface border border-dark-outline-variant flex items-start gap-2.5"
            >
              <Icon
                className="w-4 h-4 text-dark-accent shrink-0 mt-0.5"
                aria-hidden="true"
              />
              <div className="flex flex-col gap-0.5">
                <span className="font-label text-label-sm text-dark-on-surface">
                  {item.title}
                </span>
                <p className="font-body text-body-sm text-dark-on-surface-variant">
                  {item.detail}
                </p>
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
