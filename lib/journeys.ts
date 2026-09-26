import { getDatabase } from '@/lib/db';
import type {
  Journey,
  JourneyMedia,
  JourneyStatus,
  JourneyWeather,
  MediaType,
  RoutePoint,
  RoutePointInput,
  WeatherSnapshotInput,
} from '@/types/database';

// ---------- row types (SQLite 原始列名) ----------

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
  type: MediaType;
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

// ---------- mappers ----------

type JourneyListRow = JourneyRow & {
  start_latitude: number | null;
  start_longitude: number | null;
  end_latitude: number | null;
  end_longitude: number | null;
  weather_temp_c: number | null;
  weather_icon: string | null;
};

export type JourneyListItem = Journey & {
  startLatitude: number | null;
  startLongitude: number | null;
  endLatitude: number | null;
  endLongitude: number | null;
  weatherTempC: number | null;
  weatherIcon: string | null;
};

function mapJourneyListItem(row: JourneyListRow): JourneyListItem {
  return {
    ...mapJourney(row),
    startLatitude: row.start_latitude,
    startLongitude: row.start_longitude,
    endLatitude: row.end_latitude,
    endLongitude: row.end_longitude,
    weatherTempC: row.weather_temp_c,
    weatherIcon: row.weather_icon,
  };
}

function mapJourney(row: JourneyRow): Journey {
  return {
    id: row.id,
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

function mapRoutePoint(row: RoutePointRow): RoutePoint {
  return {
    id: row.id,
    journeyId: row.journey_id,
    latitude: row.latitude,
    longitude: row.longitude,
    accuracy: row.accuracy,
    altitude: row.altitude,
    speed: row.speed,
    recordedAt: row.recorded_at,
  };
}

function mapWeather(row: JourneyWeatherRow): JourneyWeather {
  return {
    id: row.id,
    journeyId: row.journey_id,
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

function mapMedia(row: JourneyMediaRow): JourneyMedia {
  return {
    id: row.id,
    journeyId: row.journey_id,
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

// ---------- helpers ----------

function haversineM(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function calcDistanceM(points: RoutePoint[]): number {
  if (points.length < 2) return 0;
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    const prev = points[i - 1];
    const curr = points[i];
    total += haversineM(prev.latitude, prev.longitude, curr.latitude, curr.longitude);
  }
  return total;
}

/** 从 YouTube URL 解析 video id */
export function parseYoutubeId(url: string): string | null {
  try {
    const u = new URL(url);
    if (u.hostname.includes('youtu.be')) return u.pathname.slice(1) || null;
    return u.searchParams.get('v');
  } catch {
    return null;
  }
}

// ---------- journeys CRUD ----------

export async function createJourney(startedAt = Date.now()): Promise<Journey> {
  const db = await getDatabase();
  const now = Date.now();

  const result = await db.runAsync(
    `INSERT INTO journeys (started_at, status, created_at, updated_at)
     VALUES (?, 'active', ?, ?)`,
    startedAt,
    now,
    now,
  );

  const row = await db.getFirstAsync<JourneyRow>(
    'SELECT * FROM journeys WHERE id = ?',
    result.lastInsertRowId,
  );

  if (!row) throw new Error('Failed to create journey');
  return mapJourney(row);
}

export async function getActiveJourney(): Promise<Journey | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<JourneyRow>(
    `SELECT * FROM journeys WHERE status = 'active' ORDER BY started_at DESC LIMIT 1`,
  );
  return row ? mapJourney(row) : null;
}

export async function finishJourney(journeyId: number): Promise<Journey | null> {
  const db = await getDatabase();
  const points = await getRoutePoints(journeyId);
  const distanceM = calcDistanceM(points);
  const now = Date.now();

  await db.runAsync(
    `UPDATE journeys
     SET ended_at = ?, status = 'completed', distance_m = ?, updated_at = ?
     WHERE id = ? AND status = 'active'`,
    now,
    distanceM,
    now,
    journeyId,
  );

  return getJourneyById(journeyId);
}

export async function cancelJourney(journeyId: number): Promise<void> {
  const db = await getDatabase();
  const now = Date.now();
  await db.runAsync(
    `UPDATE journeys SET status = 'cancelled', updated_at = ? WHERE id = ?`,
    now,
    journeyId,
  );
}

export async function getJourneyById(id: number): Promise<Journey | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<JourneyRow>(
    'SELECT * FROM journeys WHERE id = ?',
    id,
  );
  return row ? mapJourney(row) : null;
}

export async function listJourneys(limit = 50): Promise<Journey[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<JourneyRow>(
    `SELECT * FROM journeys
     WHERE status = 'completed'
     ORDER BY started_at DESC
     LIMIT ?`,
    limit,
  );
  return rows.map(mapJourney);
}

export async function listJourneysForList(limit = 50): Promise<JourneyListItem[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<JourneyListRow>(
    `SELECT
       j.*,
       (
         SELECT latitude FROM route_points
         WHERE journey_id = j.id
         ORDER BY recorded_at ASC
         LIMIT 1
       ) AS start_latitude,
       (
         SELECT longitude FROM route_points
         WHERE journey_id = j.id
         ORDER BY recorded_at ASC
         LIMIT 1
       ) AS start_longitude,
       (
         SELECT latitude FROM route_points
         WHERE journey_id = j.id
         ORDER BY recorded_at DESC
         LIMIT 1
       ) AS end_latitude,
       (
         SELECT longitude FROM route_points
         WHERE journey_id = j.id
         ORDER BY recorded_at DESC
         LIMIT 1
       ) AS end_longitude,
       w.temp_c AS weather_temp_c,
       w.icon AS weather_icon
     FROM journeys j
     LEFT JOIN journey_weather w ON w.journey_id = j.id
     WHERE j.status = 'completed'
     ORDER BY j.started_at DESC
     LIMIT ?`,
    limit,
  );
  return rows.map(mapJourneyListItem);
}

export async function updateJourneyTitle(
  journeyId: number,
  title: string,
): Promise<void> {
  const db = await getDatabase();
  await db.runAsync(
    `UPDATE journeys SET title = ?, updated_at = ? WHERE id = ?`,
    title,
    Date.now(),
    journeyId,
  );
}

export async function deleteJourney(journeyId: number): Promise<void> {
  const db = await getDatabase();
  await db.runAsync('DELETE FROM journeys WHERE id = ?', journeyId);
}

// ---------- route points ----------

export async function addRoutePoint(
  journeyId: number,
  point: RoutePointInput,
): Promise<RoutePoint> {
  const db = await getDatabase();

  const result = await db.runAsync(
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

  const row = await db.getFirstAsync<RoutePointRow>(
    'SELECT * FROM route_points WHERE id = ?',
    result.lastInsertRowId,
  );

  if (!row) throw new Error('Failed to add route point');
  return mapRoutePoint(row);
}

export async function getRoutePoints(journeyId: number): Promise<RoutePoint[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<RoutePointRow>(
    `SELECT * FROM route_points
     WHERE journey_id = ?
     ORDER BY recorded_at ASC`,
    journeyId,
  );
  return rows.map(mapRoutePoint);
}

// ---------- weather ----------

export async function saveJourneyWeather(
  journeyId: number,
  weather: WeatherSnapshotInput,
): Promise<JourneyWeather> {
  const db = await getDatabase();

  const result = await db.runAsync(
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

  const row = await db.getFirstAsync<JourneyWeatherRow>(
    'SELECT * FROM journey_weather WHERE id = ?',
    result.lastInsertRowId,
  );

  if (!row) throw new Error('Failed to save weather');
  return mapWeather(row);
}

export async function getJourneyWeather(
  journeyId: number,
): Promise<JourneyWeather | null> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<JourneyWeatherRow>(
    'SELECT * FROM journey_weather WHERE journey_id = ?',
    journeyId,
  );
  return row ? mapWeather(row) : null;
}

// ---------- media（YouTube / 图片，以后 UI 直接调） ----------

export async function addYoutubeMedia(
  journeyId: number,
  url: string,
  caption?: string,
): Promise<JourneyMedia> {
  const db = await getDatabase();
  const now = Date.now();
  const youtubeId = parseYoutubeId(url);

  const result = await db.runAsync(
    `INSERT INTO journey_media
      (journey_id, type, sort_order, created_at, url, youtube_id, caption)
     VALUES (?, 'youtube', 0, ?, ?, ?, ?)`,
    journeyId,
    now,
    url,
    youtubeId,
    caption ?? null,
  );

  const row = await db.getFirstAsync<JourneyMediaRow>(
    'SELECT * FROM journey_media WHERE id = ?',
    result.lastInsertRowId,
  );

  if (!row) throw new Error('Failed to add youtube media');
  return mapMedia(row);
}

export async function addImageMedia(
  journeyId: number,
  localUri: string,
  mimeType: string,
  options?: { caption?: string; width?: number; height?: number; sortOrder?: number },
): Promise<JourneyMedia> {
  const db = await getDatabase();
  const now = Date.now();

  const result = await db.runAsync(
    `INSERT INTO journey_media
      (journey_id, type, sort_order, created_at, local_uri, mime_type, caption, width, height)
     VALUES (?, 'image', ?, ?, ?, ?, ?, ?, ?)`,
    journeyId,
    options?.sortOrder ?? 0,
    now,
    localUri,
    mimeType,
    options?.caption ?? null,
    options?.width ?? null,
    options?.height ?? null,
  );

  const row = await db.getFirstAsync<JourneyMediaRow>(
    'SELECT * FROM journey_media WHERE id = ?',
    result.lastInsertRowId,
  );

  if (!row) throw new Error('Failed to add image media');
  return mapMedia(row);
}

export async function getJourneyMedia(journeyId: number): Promise<JourneyMedia[]> {
  const db = await getDatabase();
  const rows = await db.getAllAsync<JourneyMediaRow>(
    `SELECT * FROM journey_media
     WHERE journey_id = ?
     ORDER BY sort_order ASC, created_at ASC`,
    journeyId,
  );
  return rows.map(mapMedia);
}

export async function clearAllJourneys(): Promise<void> {
  const db = await getDatabase();
  await db.execAsync('DELETE FROM journeys');
}

export type JourneyStats = {
  count: number;
  totalDistanceM: number;
};

export async function getJourneyStats(): Promise<JourneyStats> {
  const db = await getDatabase();
  const row = await db.getFirstAsync<{ count: number; total_distance: number }>(
    `SELECT COUNT(*) AS count, COALESCE(SUM(distance_m), 0) AS total_distance
     FROM journeys
     WHERE status = 'completed'`,
  );
  return {
    count: row?.count ?? 0,
    totalDistanceM: row?.total_distance ?? 0,
  };
}