import AsyncStorage from "@react-native-async-storage/async-storage";

import {
  casingWidthForStroke,
  clampStrokeWidth,
  DEFAULT_ROUTE_EXPORT_STYLE,
  type RouteExportSize,
  type RouteExportStyle,
} from "@/lib/route-schematic";

const STORAGE_KEY = "driving_journal_route_export_style_v2";

export type RouteExportPreferences = {
  style: RouteExportStyle;
  exportSize: RouteExportSize;
};

type PersistedRouteExportPreferences = {
  strokeColor?: string;
  strokeWidth?: number;
  casingColor?: string;
  showOutline?: boolean;
  showMarkers?: boolean;
  startMarkerColor?: string;
  endMarkerColor?: string;
  exportSize?: RouteExportSize;
  canvasAspect?: string;
};

function normalizeExportSize(value: unknown): RouteExportSize {
  return value === 1024 ? 1024 : 2048;
}

function normalizeRouteExportStyle(
  value: Partial<PersistedRouteExportPreferences> | null | undefined,
): RouteExportStyle {
  const strokeWidth = clampStrokeWidth(
    value?.strokeWidth ?? DEFAULT_ROUTE_EXPORT_STYLE.strokeWidth,
  );

  return {
    strokeColor: value?.strokeColor ?? DEFAULT_ROUTE_EXPORT_STYLE.strokeColor,
    casingColor: value?.casingColor ?? DEFAULT_ROUTE_EXPORT_STYLE.casingColor,
    strokeWidth,
    casingWidth: casingWidthForStroke(strokeWidth),
    showOutline: value?.showOutline ?? DEFAULT_ROUTE_EXPORT_STYLE.showOutline,
    showMarkers: value?.showMarkers ?? DEFAULT_ROUTE_EXPORT_STYLE.showMarkers,
    startMarkerColor:
      value?.startMarkerColor ?? DEFAULT_ROUTE_EXPORT_STYLE.startMarkerColor,
    endMarkerColor:
      value?.endMarkerColor ?? DEFAULT_ROUTE_EXPORT_STYLE.endMarkerColor,
  };
}

export const DEFAULT_ROUTE_EXPORT_PREFERENCES: RouteExportPreferences = {
  style: DEFAULT_ROUTE_EXPORT_STYLE,
  exportSize: 2048,
};

export async function loadRouteExportPreferences(): Promise<RouteExportPreferences> {
  try {
    const raw = await AsyncStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_ROUTE_EXPORT_PREFERENCES;

    const parsed = JSON.parse(raw) as PersistedRouteExportPreferences;
    return {
      style: normalizeRouteExportStyle(parsed),
      exportSize: normalizeExportSize(parsed.exportSize),
    };
  } catch {
    return DEFAULT_ROUTE_EXPORT_PREFERENCES;
  }
}

export async function saveRouteExportPreferences(
  preferences: RouteExportPreferences,
): Promise<void> {
  const { style, exportSize } = preferences;
  const payload: PersistedRouteExportPreferences = {
    strokeColor: style.strokeColor,
    casingColor: style.casingColor,
    strokeWidth: style.strokeWidth,
    showOutline: style.showOutline,
    showMarkers: style.showMarkers,
    startMarkerColor: style.startMarkerColor,
    endMarkerColor: style.endMarkerColor,
    exportSize,
  };

  await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
}

/** @deprecated Use loadRouteExportPreferences */
export async function loadRouteExportStyle(): Promise<RouteExportStyle> {
  const preferences = await loadRouteExportPreferences();
  return preferences.style;
}

/** @deprecated Use saveRouteExportPreferences */
export async function saveRouteExportStyle(style: RouteExportStyle): Promise<void> {
  const current = await loadRouteExportPreferences();
  await saveRouteExportPreferences({ ...current, style });
}
