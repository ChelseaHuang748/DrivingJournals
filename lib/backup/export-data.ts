import Constants from "expo-constants";

import { getDatabase } from "@/lib/db";
import { getAppSettings } from "@/lib/settings";
import type {
  BackupJourneyEntry,
  BackupMedia,
  BackupRoutePoint,
  BackupWeather,
  AppBackup,
  BACKUP_VERSION,
} from "@/lib/backup/types";
import type {
  Journey,
  JourneyMedia,
  JourneyStatus,
  JourneyWeather,
  RoutePoint,
} from "@/types/database";

type JourneyRow = {
  id: number;
  title: string | null;
  started_at: number;
  ended_at: number | null;
  status: JourneyStatus;
  distance_m: number | null;
  notes: string | null;
  created_at: number;
  updated_at: number;
};

type RoutePointRow = {
  id: number;
  journey_id: number;
  latitude: number;
  longitude: number;
  accuracy: number | null;
  altitude: number | null;
  speed: number | null;
  recorded_at: number;
};

type JourneyWeatherRow = {
  id: number;
  journey_id: number;
  fetched_at: number;
  source: string;
  temp_c: number | null;
  feels_like_c: number | null;
  condition: string | null;
  description: string | null;
  humidity: number | null;
  wind_speed: number | null;
  wind_deg: number | null;
  precip_mm: number | null;
  visibility_m: number | null;
  icon: string | null;
  latitude: number;
  longitude: number;
  raw_json: string | null;
};

type JourneyMediaRow = {
  id: number;
  journey_id: number;
  type: JourneyMedia["type"];
  sort_order: number;
  created_at: number;
  url: string | null;
  local_uri: string | null;
  caption: string | null;
  youtube_id: string | null;
  mime_type: string | null;
  width: number | null;
  height: number | null;
};

function mapJourney(row: JourneyRow): Omit<Journey, "id"> {
  return {
    title: row.title,
    startedAt: row.started_at,
    endedAt: row.ended_at,
    status: row.status,
    distanceM: row.distance_m,
    notes: row.notes,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function mapRoutePoint(row: RoutePointRow): BackupRoutePoint {
  return {
    latitude: row.latitude,
    longitude: row.longitude,
    accuracy: row.accuracy,
    altitude: row.altitude,
    speed: row.speed,
    recordedAt: row.recorded_at,
  };
}

function mapWeather(row: JourneyWeatherRow): BackupWeather {
  return {
    fetchedAt: row.fetched_at,
    source: row.source,
    tempC: row.temp_c,
    feelsLikeC: row.feels_like_c,
    condition: row.condition,
    description: row.description,
    humidity: row.humidity,
    windSpeed: row.wind_speed,
    windDeg: row.wind_deg,
    precipMm: row.precip_mm,
    visibilityM: row.visibility_m,
    icon: row.icon,
    latitude: row.latitude,
    longitude: row.longitude,
    rawJson: row.raw_json,
  };
}

function mapMedia(row: JourneyMediaRow): BackupMedia {
  return {
    type: row.type,
    sortOrder: row.sort_order,
    createdAt: row.created_at,
    url: row.url,
    localUri: row.local_uri,
    caption: row.caption,
    youtubeId: row.youtube_id,
    mimeType: row.mime_type,
    width: row.width,
    height: row.height,
  };
}

export async function buildAppBackup(): Promise<AppBackup> {
  const db = await getDatabase();
  const settings = await getAppSettings();

  const journeyRows = await db.getAllAsync<JourneyRow>(
    `SELECT * FROM journeys
     WHERE status IN ('completed', 'cancelled')
     ORDER BY started_at ASC`,
  );

  const journeys: BackupJourneyEntry[] = [];

  for (const journeyRow of journeyRows) {
    const routePointRows = await db.getAllAsync<RoutePointRow>(
      `SELECT * FROM route_points
       WHERE journey_id = ?
       ORDER BY recorded_at ASC`,
      journeyRow.id,
    );

    const weatherRow = await db.getFirstAsync<JourneyWeatherRow>(
      "SELECT * FROM journey_weather WHERE journey_id = ?",
      journeyRow.id,
    );

    const mediaRows = await db.getAllAsync<JourneyMediaRow>(
      `SELECT * FROM journey_media
       WHERE journey_id = ?
       ORDER BY sort_order ASC, created_at ASC`,
      journeyRow.id,
    );

    journeys.push({
      journey: mapJourney(journeyRow),
      routePoints: routePointRows.map(mapRoutePoint),
      weather: weatherRow ? mapWeather(weatherRow) : null,
      media: mediaRows.map(mapMedia),
    });
  }

  return {
    version: 1 as typeof BACKUP_VERSION,
    exportedAt: Date.now(),
    appVersion: Constants.expoConfig?.version ?? null,
    settings,
    journeys,
  };
}

export function serializeAppBackup(backup: AppBackup): string {
  return JSON.stringify(backup, null, 2);
}
