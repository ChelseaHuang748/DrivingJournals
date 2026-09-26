import { getDatabase } from "@/lib/db";
import { saveAppSettings, type AppSettings } from "@/lib/settings";
import {
  BACKUP_VERSION,
  type AppBackup,
  type BackupJourneyEntry,
  type ImportMode,
  type ImportResult,
} from "@/lib/backup/types";
import type { JourneyStatus } from "@/types/database";

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function normalizeImportedStatus(
  entry: BackupJourneyEntry,
): JourneyStatus {
  if (entry.journey.status === "active") {
    return "completed";
  }
  return entry.journey.status;
}

function normalizeImportedEndedAt(entry: BackupJourneyEntry): number | null {
  if (entry.journey.endedAt != null) {
    return entry.journey.endedAt;
  }

  const lastPoint = entry.routePoints.at(-1);
  if (lastPoint) {
    return lastPoint.recordedAt;
  }

  return entry.journey.startedAt;
}

function parseSettings(value: unknown): AppSettings {
  if (!isObject(value)) {
    throw new Error("Backup settings are invalid.");
  }

  return value as AppSettings;
}

function parseJourneyEntry(value: unknown): BackupJourneyEntry {
  if (!isObject(value) || !isObject(value.journey)) {
    throw new Error("Backup journey entry is invalid.");
  }

  const journey = value.journey;
  if (
    typeof journey.startedAt !== "number" ||
    typeof journey.createdAt !== "number" ||
    typeof journey.updatedAt !== "number" ||
    typeof journey.status !== "string"
  ) {
    throw new Error("Backup journey fields are invalid.");
  }

  const routePoints = Array.isArray(value.routePoints) ? value.routePoints : [];
  const media = Array.isArray(value.media) ? value.media : [];
  const weather =
    value.weather == null || isObject(value.weather) ? value.weather : null;

  return {
    journey: journey as BackupJourneyEntry["journey"],
    routePoints: routePoints as BackupJourneyEntry["routePoints"],
    weather: weather as BackupJourneyEntry["weather"],
    media: media as BackupJourneyEntry["media"],
  };
}

export function parseAppBackup(raw: string): AppBackup {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    throw new Error("Backup file is not valid JSON.");
  }

  if (!isObject(parsed)) {
    throw new Error("Backup file format is invalid.");
  }

  if (parsed.version !== BACKUP_VERSION) {
    throw new Error(`Unsupported backup version: ${String(parsed.version)}`);
  }

  if (!Array.isArray(parsed.journeys)) {
    throw new Error("Backup journeys are missing.");
  }

  return {
    version: BACKUP_VERSION,
    exportedAt:
      typeof parsed.exportedAt === "number" ? parsed.exportedAt : Date.now(),
    appVersion:
      typeof parsed.appVersion === "string" ? parsed.appVersion : null,
    settings: parseSettings(parsed.settings),
    journeys: parsed.journeys.map(parseJourneyEntry),
  };
}

async function insertJourneyEntry(
  entry: BackupJourneyEntry,
): Promise<{ routePointsImported: number }> {
  const db = await getDatabase();
  const status = normalizeImportedStatus(entry);
  const endedAt = normalizeImportedEndedAt(entry);
  const now = Date.now();

  const result = await db.runAsync(
    `INSERT INTO journeys
      (title, started_at, ended_at, status, distance_m, notes, created_at, updated_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    entry.journey.title,
    entry.journey.startedAt,
    endedAt,
    status,
    entry.journey.distanceM,
    entry.journey.notes,
    entry.journey.createdAt,
    entry.journey.updatedAt ?? now,
  );

  const journeyId = result.lastInsertRowId;

  for (const point of entry.routePoints) {
    await db.runAsync(
      `INSERT INTO route_points
        (journey_id, latitude, longitude, accuracy, altitude, speed, recorded_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      journeyId,
      point.latitude,
      point.longitude,
      point.accuracy,
      point.altitude,
      point.speed,
      point.recordedAt,
    );
  }

  if (entry.weather) {
    const weather = entry.weather;
    await db.runAsync(
      `INSERT INTO journey_weather (
        journey_id, fetched_at, source,
        temp_c, feels_like_c, condition, description,
        humidity, wind_speed, wind_deg, precip_mm, visibility_m, icon,
        latitude, longitude, raw_json
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      journeyId,
      weather.fetchedAt,
      weather.source,
      weather.tempC,
      weather.feelsLikeC,
      weather.condition,
      weather.description,
      weather.humidity,
      weather.windSpeed,
      weather.windDeg,
      weather.precipMm,
      weather.visibilityM,
      weather.icon,
      weather.latitude,
      weather.longitude,
      weather.rawJson,
    );
  }

  for (const media of entry.media) {
    await db.runAsync(
      `INSERT INTO journey_media
        (journey_id, type, sort_order, created_at, url, local_uri, caption, youtube_id, mime_type, width, height)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      journeyId,
      media.type,
      media.sortOrder,
      media.createdAt,
      media.url,
      media.localUri,
      media.caption,
      media.youtubeId,
      media.mimeType,
      media.width,
      media.height,
    );
  }

  return { routePointsImported: entry.routePoints.length };
}

export async function importAppBackup(
  backup: AppBackup,
  mode: ImportMode,
  options?: { importSettings?: boolean },
): Promise<ImportResult> {
  const db = await getDatabase();
  let journeysImported = 0;
  let routePointsImported = 0;

  await db.withTransactionAsync(async () => {
    if (mode === "replace") {
      await db.execAsync("DELETE FROM journeys");
    }

    for (const entry of backup.journeys) {
      const inserted = await insertJourneyEntry(entry);
      journeysImported += 1;
      routePointsImported += inserted.routePointsImported;
    }
  });

  if (options?.importSettings ?? mode === "replace") {
    await saveAppSettings(backup.settings);
  }

  return { journeysImported, routePointsImported };
}
