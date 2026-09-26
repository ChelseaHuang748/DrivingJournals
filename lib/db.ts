import * as SQLite from 'expo-sqlite';

const DB_NAME = 'driving_journal.db';

let dbPromise: Promise<SQLite.SQLiteDatabase> | null = null;

const SCHEMA_SQL = `
PRAGMA journal_mode = WAL;
PRAGMA foreign_keys = ON;

CREATE TABLE IF NOT EXISTS journeys (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  title       TEXT,
  started_at  INTEGER NOT NULL,
  ended_at    INTEGER,
  status      TEXT NOT NULL DEFAULT 'active',
  distance_m  REAL,
  notes       TEXT,
  created_at  INTEGER NOT NULL,
  updated_at  INTEGER NOT NULL
);

CREATE TABLE IF NOT EXISTS route_points (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  journey_id  INTEGER NOT NULL,
  latitude    REAL NOT NULL,
  longitude   REAL NOT NULL,
  accuracy    REAL,
  altitude    REAL,
  speed       REAL,
  recorded_at INTEGER NOT NULL,
  FOREIGN KEY (journey_id) REFERENCES journeys(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_route_points_journey
  ON route_points(journey_id);

CREATE INDEX IF NOT EXISTS idx_route_points_time
  ON route_points(journey_id, recorded_at);

CREATE TABLE IF NOT EXISTS journey_media (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  journey_id  INTEGER NOT NULL,
  type        TEXT NOT NULL,
  sort_order  INTEGER NOT NULL DEFAULT 0,
  created_at  INTEGER NOT NULL,
  url         TEXT,
  local_uri   TEXT,
  caption     TEXT,
  youtube_id  TEXT,
  mime_type   TEXT,
  width       INTEGER,
  height      INTEGER,
  FOREIGN KEY (journey_id) REFERENCES journeys(id) ON DELETE CASCADE
);

CREATE INDEX IF NOT EXISTS idx_journey_media_journey
  ON journey_media(journey_id);

CREATE TABLE IF NOT EXISTS journey_weather (
  id              INTEGER PRIMARY KEY AUTOINCREMENT,
  journey_id      INTEGER NOT NULL UNIQUE,
  fetched_at      INTEGER NOT NULL,
  source          TEXT NOT NULL,
  temp_c          REAL,
  feels_like_c    REAL,
  condition       TEXT,
  description     TEXT,
  humidity        INTEGER,
  wind_speed      REAL,
  wind_deg        INTEGER,
  precip_mm       REAL,
  visibility_m    REAL,
  icon            TEXT,
  latitude        REAL NOT NULL,
  longitude       REAL NOT NULL,
  raw_json        TEXT,
  FOREIGN KEY (journey_id) REFERENCES journeys(id) ON DELETE CASCADE
);
`;

async function openDatabase(): Promise<SQLite.SQLiteDatabase> {
  const db = await SQLite.openDatabaseAsync(DB_NAME);
  await db.execAsync(SCHEMA_SQL);
  return db;
}

export function getDatabase(): Promise<SQLite.SQLiteDatabase> {
  if (!dbPromise) {
    dbPromise = openDatabase();
  }
  return dbPromise;
}

/** App 启动时调一次，确保表已建好 */
export async function initDatabase(): Promise<void> {
  await getDatabase();
}