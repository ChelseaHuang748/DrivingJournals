import type { WeatherSnapshotInput } from "@/types/database";

type OpenMeteoCurrent = {
  time: string;
  temperature_2m: number;
  relative_humidity_2m: number;
  apparent_temperature: number;
  weather_code: number;
  wind_speed_10m: number;
  wind_direction_10m: number;
  precipitation: number;
};

type OpenMeteoResponse = {
  current: OpenMeteoCurrent;
};

/** WMO weather code → short label for UI */
export function weatherCodeToLabel(code: number): string {
  if (code === 0) return "Sunny";
  if (code === 1) return "Mainly clear";
  if (code === 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if (code === 45 || code === 48) return "Foggy";
  if (code >= 51 && code <= 57) return "Drizzle";
  if (code >= 61 && code <= 67) return "Rainy";
  if (code >= 71 && code <= 77) return "Snowy";
  if (code >= 80 && code <= 82) return "Rain showers";
  if (code >= 85 && code <= 86) return "Snow showers";
  if (code >= 95 && code <= 99) return "Thunderstorm";
  return "Unknown";
}

export function weatherCodeToIonicon(code: number): string {
  if (code === 0) return "sunny";
  if (code === 1 || code === 2) return "partly-sunny";
  if (code === 3) return "cloudy";
  if (code === 45 || code === 48) return "cloudy";
  if (code >= 51 && code <= 67) return "rainy";
  if (code >= 71 && code <= 77) return "snow";
  if (code >= 80 && code <= 82) return "rainy";
  if (code >= 85 && code <= 86) return "snow";
  if (code >= 95 && code <= 99) return "thunderstorm";
  return "cloud-outline";
}

export function weatherCodeToSFSymbol(code: number): string {
  if (code === 0) return "sun.max.fill";
  if (code === 1 || code === 2) return "cloud.sun.fill";
  if (code === 3) return "cloud.fill";
  if (code === 45 || code === 48) return "cloud.fog.fill";
  if (code >= 51 && code <= 57) return "cloud.drizzle.fill";
  if (code >= 61 && code <= 67) return "cloud.rain.fill";
  if (code >= 71 && code <= 77) return "cloud.snow.fill";
  if (code >= 80 && code <= 82) return "cloud.heavyrain.fill";
  if (code >= 85 && code <= 86) return "cloud.snow.fill";
  if (code >= 95 && code <= 99) return "cloud.bolt.rain.fill";
  return "cloud.fill";
}

export function weatherCodeToIconColor(code: number, isDark = false): string {
  if (code === 0) return isDark ? "#FFD60A" : "#E8920A";
  if (code === 1 || code === 2) return isDark ? "#FFB340" : "#D97706";
  if (code === 3) return isDark ? "#AEAEB2" : "#6B7280";
  if (code === 45 || code === 48) return isDark ? "#98989D" : "#64748B";
  if (code >= 51 && code <= 67) return isDark ? "#64B5FF" : "#2563EB";
  if (code >= 71 && code <= 77) return isDark ? "#7DD3FC" : "#0284C7";
  if (code >= 80 && code <= 82) return isDark ? "#64B5FF" : "#2563EB";
  if (code >= 85 && code <= 86) return isDark ? "#7DD3FC" : "#0284C7";
  if (code >= 95 && code <= 99) return isDark ? "#C084FC" : "#7C3AED";
  return isDark ? "#AEAEB2" : "#6B7280";
}

export function formatWeatherTemperature(tempC: number): string {
  return `${Math.round(tempC)}°`;
}

const CONDITION_LABELS: Record<string, string> = {
  Clear: "Sunny",
  Cloudy: "Cloudy",
  Fog: "Foggy",
  Rain: "Rainy",
  Snow: "Snowy",
  Storm: "Thunderstorm",
};

export function formatWeatherLabel(weather: {
  condition: string | null;
  description: string | null;
  icon: string | null;
}): string {
  const code = weather.icon != null ? Number(weather.icon) : Number.NaN;
  if (!Number.isNaN(code)) {
    return weatherCodeToLabel(code);
  }
  if (weather.condition && CONDITION_LABELS[weather.condition]) {
    return CONDITION_LABELS[weather.condition];
  }
  return weather.description ?? weather.condition ?? "—";
}

export function formatWindDirection(deg: number | null): string | null {
  if (deg == null) return null;
  const directions = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  return directions[Math.round(deg / 45) % 8];
}

export function formatWind(
  speedKmh: number | null,
  deg: number | null,
): string | null {
  if (speedKmh == null && deg == null) return null;
  const direction = formatWindDirection(deg);
  if (speedKmh != null && direction) {
    return `${Math.round(speedKmh)} km/h ${direction}`;
  }
  if (speedKmh != null) return `${Math.round(speedKmh)} km/h`;
  return direction;
}

export type WeatherDetailRow = {
  label: string;
  value: string;
};

export function getWeatherDetailRows(weather: {
  tempC: number | null;
  feelsLikeC: number | null;
  humidity: number | null;
  windSpeed: number | null;
  windDeg: number | null;
  precipMm: number | null;
  visibilityM: number | null;
  fetchedAt: number;
  source: string;
}): WeatherDetailRow[] {
  const rows: (WeatherDetailRow | null)[] = [
    weather.tempC != null
      ? { label: "Temperature", value: `${weather.tempC.toFixed(1)}°C` }
      : null,
    weather.feelsLikeC != null
      ? { label: "Feels like", value: `${weather.feelsLikeC.toFixed(1)}°C` }
      : null,
    weather.humidity != null
      ? { label: "Humidity", value: `${weather.humidity}%` }
      : null,
    formatWind(weather.windSpeed, weather.windDeg)
      ? {
          label: "Wind",
          value: formatWind(weather.windSpeed, weather.windDeg)!,
        }
      : null,
    weather.precipMm != null
      ? { label: "Precipitation", value: `${weather.precipMm} mm` }
      : null,
    weather.visibilityM != null
      ? {
          label: "Visibility",
          value:
            weather.visibilityM >= 1000
              ? `${(weather.visibilityM / 1000).toFixed(1)} km`
              : `${Math.round(weather.visibilityM)} m`,
        }
      : null,
    weather.source
      ? {
          label: "Source",
          value:
            weather.source === "open-meteo" ? "Open-Meteo" : weather.source,
        }
      : null,
  ];

  return rows.filter((row): row is WeatherDetailRow => row != null);
}

/** WMO code → stored condition + description */
function weatherCodeToText(code: number): {
  condition: string;
  description: string;
} {
  const label = weatherCodeToLabel(code);
  if (code === 0) return { condition: "Clear", description: label };
  if (code <= 3) return { condition: "Cloudy", description: label };
  if (code <= 48) return { condition: "Fog", description: label };
  if (code <= 67) return { condition: "Rain", description: label };
  if (code <= 77) return { condition: "Snow", description: label };
  if (code <= 82) return { condition: "Rain", description: label };
  if (code <= 86) return { condition: "Snow", description: label };
  if (code <= 99) return { condition: "Storm", description: label };
  return { condition: "Unknown", description: label };
}

export async function fetchWeatherSnapshot(
  latitude: number,
  longitude: number,
): Promise<WeatherSnapshotInput | null> {
  try {
    const params = new URLSearchParams({
      latitude: String(latitude),
      longitude: String(longitude),
      current: [
        "temperature_2m",
        "relative_humidity_2m",
        "apparent_temperature",
        "weather_code",
        "wind_speed_10m",
        "wind_direction_10m",
        "precipitation",
      ].join(","),
    });

    const res = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`);
    if (!res.ok) return null;

    const data = (await res.json()) as OpenMeteoResponse;
    const current = data.current;
    const text = weatherCodeToText(current.weather_code);

    return {
      fetchedAt: Date.now(),
      source: "open-meteo",
      tempC: current.temperature_2m,
      feelsLikeC: current.apparent_temperature,
      condition: text.condition,
      description: text.description,
      humidity: current.relative_humidity_2m,
      windSpeed: current.wind_speed_10m,
      windDeg: current.wind_direction_10m,
      precipMm: current.precipitation,
      visibilityM: null,
      icon: String(current.weather_code),
      latitude,
      longitude,
      rawJson: JSON.stringify(data),
    };
  } catch {
    return null;
  }
}
