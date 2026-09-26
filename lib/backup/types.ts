import type { AppSettings } from "@/lib/settings";
import type {
  Journey,
  JourneyMedia,
  JourneyStatus,
  JourneyWeather,
  RoutePoint,
} from "@/types/database";

export const BACKUP_VERSION = 1 as const;

export type BackupRoutePoint = Omit<RoutePoint, "id" | "journeyId">;
export type BackupWeather = Omit<JourneyWeather, "id" | "journeyId">;
export type BackupMedia = Omit<JourneyMedia, "id" | "journeyId">;
export type BackupJourney = Omit<Journey, "id">;

export type BackupJourneyEntry = {
  journey: BackupJourney;
  routePoints: BackupRoutePoint[];
  weather: BackupWeather | null;
  media: BackupMedia[];
};

export type AppBackup = {
  version: typeof BACKUP_VERSION;
  exportedAt: number;
  appVersion: string | null;
  settings: AppSettings;
  journeys: BackupJourneyEntry[];
};

export type ImportMode = "merge" | "replace";

export type ImportResult = {
  journeysImported: number;
  routePointsImported: number;
};
