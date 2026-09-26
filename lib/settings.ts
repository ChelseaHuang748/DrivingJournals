import AsyncStorage from "@react-native-async-storage/async-storage";
import * as Location from "expo-location";

const STORAGE_KEY = "driving_journal_settings";

export type LocationAccuracyPref = "high" | "balanced" | "low";
export type ThemeMode = "system" | "light" | "dark";

export type AppSettings = {
  distanceInterval: number;
  timeInterval: number;
  locationAccuracy: LocationAccuracyPref;
  themeMode: ThemeMode;
  /** Positive = show lyrics earlier; negative = later. */
  lyricsLeadSeconds: number;
};

export const LYRICS_LEAD_STEP_SECONDS = 0.2;
export const LYRICS_LEAD_MIN_SECONDS = -2;
export const LYRICS_LEAD_MAX_SECONDS = 4;

export const DISTANCE_INTERVAL_OPTIONS = [5, 10, 20, 50] as const;
export const TIME_INTERVAL_OPTIONS = [1000, 3000, 5000] as const;

export const LOCATION_ACCURACY_OPTIONS: {
  value: LocationAccuracyPref;
  label: string;
}[] = [
  { value: "high", label: "High" },
  { value: "balanced", label: "Balanced" },
  { value: "low", label: "Low" },
];

export const THEME_MODE_OPTIONS: { value: ThemeMode; label: string }[] = [
  { value: "system", label: "System" },
  { value: "light", label: "Light" },
  { value: "dark", label: "Dark" },
];

export const DEFAULT_SETTINGS: AppSettings = {
  distanceInterval: 5,
  timeInterval: 1000,
  locationAccuracy: "high",
  themeMode: "system",
  lyricsLeadSeconds: 0.8,
};

export function accuracyPrefToExpo(
  pref: LocationAccuracyPref,
): Location.Accuracy {
  switch (pref) {
    case "balanced":
      return Location.Accuracy.Balanced;
    case "low":
      return Location.Accuracy.Low;
    default:
      return Location.Accuracy.High;
  }
}

export function formatAccuracyLabel(pref: LocationAccuracyPref): string {
  return LOCATION_ACCURACY_OPTIONS.find((o) => o.value === pref)?.label ?? pref;
}

export function formatThemeModeLabel(mode: ThemeMode): string {
  return THEME_MODE_OPTIONS.find((o) => o.value === mode)?.label ?? mode;
}

export function formatLyricsLeadLabel(seconds: number): string {
  if (seconds === 0) {
    return "Synced";
  }
  if (seconds > 0) {
    return `${seconds.toFixed(1)}s earlier`;
  }
  return `${Math.abs(seconds).toFixed(1)}s later`;
}

export async function getAppSettings(): Promise<AppSettings> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_SETTINGS;
    return { ...DEFAULT_SETTINGS, ...JSON.parse(raw) };
  } catch {
    return DEFAULT_SETTINGS;
  }
}

export async function saveAppSettings(settings: AppSettings): Promise<void> {
  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(settings));
}

export async function updateAppSettings(
  patch: Partial<AppSettings>,
): Promise<AppSettings> {
  const current = await getAppSettings();
  const next = { ...current, ...patch };
  await saveAppSettings(next);
  return next;
}
