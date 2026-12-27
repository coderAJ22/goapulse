import type { Zone } from "@/types/database";
import type { WeatherAdvisory } from "@/types/intelligence";

/**
 * Current weather per zone from Open-Meteo (no key; only zone centre
 * coordinates are sent). Advisory only: it never feeds the pressure score.
 */
const ENDPOINT = "https://api.open-meteo.com/v1/forecast";
const TIMEOUT_MS = 2500;
const ATTRIBUTION = "Weather data by Open-Meteo.com (CC BY 4.0)";

export interface CurrentWeather {
  time: number;
  temperature_2m: number | null;
  apparent_temperature: number | null;
  weather_code: number | null;
  wind_gusts_10m: number | null;
}

/** weather_code follows WMO codes: 95+ thunderstorm, 65/67/82 heavy rain. */
export function toAdvisory(current: CurrentWeather): WeatherAdvisory {
  const code = current.weather_code ?? 0;
  const gust = current.wind_gusts_10m ?? 0;
  const feelsLike = current.apparent_temperature ?? 0;

  const warnings: string[] = [];
  const cautions: string[] = [];
  if (code >= 95) warnings.push("thunderstorm");
  if ([65, 67, 82].includes(code)) warnings.push("heavy rain");
  else if ((code >= 61 && code <= 67) || code === 80 || code === 81) cautions.push("rain");
  if (gust >= 60) warnings.push(`strong gusts of ${Math.round(gust)} km/h`);
  else if (gust >= 40) cautions.push(`gusts of ${Math.round(gust)} km/h`);
  if (feelsLike >= 41) warnings.push(`feels like ${Math.round(feelsLike)}°C`);
  else if (feelsLike >= 36) cautions.push(`feels like ${Math.round(feelsLike)}°C`);

  const notes = [...warnings, ...cautions];
  return {
    level: warnings.length > 0 ? "warning" : cautions.length > 0 ? "caution" : "none",
    summary: notes.length > 0 ? notes.join(", ") : "No weather concerns",
    temperature_c: current.temperature_2m,
    wind_gust_kmh: current.wind_gusts_10m,
    observed_at: new Date(current.time * 1000).toISOString(),
    source: "partner_api",
    attribution: ATTRIBUTION,
  };
}

/** Weather is optional, so any failure returns an empty map. */
export async function fetchZoneWeather(zones: Zone[]): Promise<Map<string, WeatherAdvisory>> {
  const result = new Map<string, WeatherAdvisory>();
  if (zones.length === 0) return result;

  const params = new URLSearchParams({
    latitude: zones.map((z) => z.center_lat).join(","),
    longitude: zones.map((z) => z.center_lng).join(","),
    current: "temperature_2m,apparent_temperature,weather_code,wind_gusts_10m",
    timeformat: "unixtime",
  });

  try {
    const response = await fetch(`${ENDPOINT}?${params}`, {
      signal: AbortSignal.timeout(TIMEOUT_MS),
      next: { revalidate: 900 },
    } as RequestInit);
    if (!response.ok) return result;

    const body: unknown = await response.json();
    const entries = (Array.isArray(body) ? body : [body]) as Array<{ current?: CurrentWeather }>;
    zones.forEach((zone, index) => {
      const current = entries[index]?.current;
      if (current) result.set(zone.id, toAdvisory(current));
    });
  } catch {
    console.warn("[intelligence] Weather unavailable; continuing without it.");
  }
  return result;
}
