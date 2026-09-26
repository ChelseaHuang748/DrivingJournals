export type LatLng = {
  latitude: number;
  longitude: number;
};

export type RouteRange = {
  startPercent: number;
  endPercent: number;
};

export type SchematicPoint = {
  x: number;
  y: number;
};

export const SCHEMATIC_SIZE = 1024;
export const SCHEMATIC_EXPORT_SIZE = 2048;
export const SCHEMATIC_PADDING = 80;
export const MIN_RANGE_PERCENT = 0.02;
export const ROUTE_STROKE_WIDTH = 14;
export const ROUTE_CASING_WIDTH = 21;
export const ROUTE_STROKE_COLOR = "#F97316";
export const ROUTE_CASING_COLOR = "#FFFFFF";
export const ROUTE_CONTEXT_STROKE_COLOR = "#9CA3AF";
export const ROUTE_START_MARKER_COLOR = "#22C55E";
export const ROUTE_END_MARKER_COLOR = "#EF4444";

export type RouteExportSize = 1024 | 2048;

export type RouteExportStyle = {
  strokeColor: string;
  strokeWidth: number;
  casingColor: string;
  casingWidth: number;
  showOutline: boolean;
  showMarkers: boolean;
  startMarkerColor: string;
  endMarkerColor: string;
};

export const DEFAULT_ROUTE_EXPORT_STYLE: RouteExportStyle = {
  strokeColor: ROUTE_STROKE_COLOR,
  strokeWidth: ROUTE_STROKE_WIDTH,
  casingColor: ROUTE_CASING_COLOR,
  casingWidth: ROUTE_CASING_WIDTH,
  showOutline: true,
  showMarkers: true,
  startMarkerColor: ROUTE_START_MARKER_COLOR,
  endMarkerColor: ROUTE_END_MARKER_COLOR,
};

export const ROUTE_EXPORT_SIZE_OPTIONS = [
  { label: "Standard", value: 2048 as RouteExportSize },
  { label: "Small", value: 1024 as RouteExportSize },
] as const;

export function effectiveCasingWidth(style: RouteExportStyle): number {
  return style.showOutline ? style.casingWidth : 0;
}

export const ROUTE_COLOR_OPTIONS = [
  { label: "Orange", value: "#F97316" },
  { label: "Blue", value: "#3B82F6" },
  { label: "Green", value: "#22C55E" },
  { label: "Red", value: "#EF4444" },
  { label: "Yellow", value: "#EAB308" },
  { label: "Coral", value: "#FB7185" },
  { label: "Amber", value: "#F59E0B" },
  { label: "Peach", value: "#FDBA74" },
  { label: "Rose", value: "#F43F5E" },
  { label: "Cyan", value: "#06B6D4" },
  { label: "Teal", value: "#14B8A6" },
  { label: "Sky", value: "#0EA5E9" },
  { label: "Indigo", value: "#6366F1" },
  { label: "Violet", value: "#8B5CF6" },
  { label: "Lime", value: "#84CC16" },
  { label: "Emerald", value: "#10B981" },
  { label: "Olive", value: "#65A30D" },
  { label: "Brown", value: "#92400E" },
  { label: "Pink", value: "#EC4899" },
  { label: "Magenta", value: "#D946EF" },
  { label: "Purple", value: "#A855F7" },
  { label: "White", value: "#FFFFFF" },
  { label: "Cream", value: "#F5F5F4" },
  { label: "Silver", value: "#D1D5DB" },
  { label: "Gray", value: "#6B7280" },
  { label: "Charcoal", value: "#374151" },
  { label: "Black", value: "#111827" },
] as const;

export function isLightRouteColor(color: string): boolean {
  const hex = color.replace("#", "");
  if (hex.length !== 6) return false;

  const red = parseInt(hex.slice(0, 2), 16);
  const green = parseInt(hex.slice(2, 4), 16);
  const blue = parseInt(hex.slice(4, 6), 16);
  const luminance = (0.299 * red + 0.587 * green + 0.114 * blue) / 255;

  return luminance > 0.72;
}

export type RouteExportTheme = {
  id: string;
  label: string;
  strokeColor: string;
  casingColor: string;
};

export const ROUTE_EXPORT_THEMES: RouteExportTheme[] = [
  {
    id: "classic",
    label: "Classic",
    strokeColor: "#F97316",
    casingColor: "#FFFFFF",
  },
  {
    id: "pacific",
    label: "Pacific",
    strokeColor: "#0891B2",
    casingColor: "#FFFFFF",
  },
  {
    id: "forest",
    label: "Forest",
    strokeColor: "#16A34A",
    casingColor: "#DCFCE7",
  },
  {
    id: "ruby",
    label: "Ruby",
    strokeColor: "#E11D48",
    casingColor: "#FFFFFF",
  },
  {
    id: "royal",
    label: "Royal",
    strokeColor: "#4F46E5",
    casingColor: "#E0E7FF",
  },
  {
    id: "amber",
    label: "Amber",
    strokeColor: "#F59E0B",
    casingColor: "#111827",
  },
  {
    id: "midnight",
    label: "Midnight",
    strokeColor: "#F8FAFC",
    casingColor: "#0F172A",
  },
  {
    id: "pearl",
    label: "Pearl",
    strokeColor: "#FFFFFF",
    casingColor: "#475569",
  },
  {
    id: "ocean-deep",
    label: "Ocean Deep",
    strokeColor: "#38BDF8",
    casingColor: "#1E40AF",
  },
  {
    id: "sunset",
    label: "Sunset",
    strokeColor: "#FB923C",
    casingColor: "#7F1D1D",
  },
  {
    id: "blossom",
    label: "Blossom",
    strokeColor: "#F472B6",
    casingColor: "#FFFFFF",
  },
  {
    id: "violet",
    label: "Violet",
    strokeColor: "#A78BFA",
    casingColor: "#4C1D95",
  },
  {
    id: "lime",
    label: "Lime",
    strokeColor: "#A3E635",
    casingColor: "#365314",
  },
  {
    id: "espresso",
    label: "Espresso",
    strokeColor: "#D6B085",
    casingColor: "#3E2723",
  },
  {
    id: "arctic",
    label: "Arctic",
    strokeColor: "#22D3EE",
    casingColor: "#FFFFFF",
  },
  {
    id: "graphite",
    label: "Graphite",
    strokeColor: "#374151",
    casingColor: "#FFFFFF",
  },
  {
    id: "coral",
    label: "Coral",
    strokeColor: "#FB7185",
    casingColor: "#FFEDD5",
  },
  {
    id: "electric",
    label: "Electric",
    strokeColor: "#22D3EE",
    casingColor: "#312E81",
  },
];

export function findRouteExportTheme(
  strokeColor: string,
  casingColor: string,
): RouteExportTheme | null {
  return (
    ROUTE_EXPORT_THEMES.find(
      (theme) =>
        theme.strokeColor === strokeColor && theme.casingColor === casingColor,
    ) ?? null
  );
}

export function applyRouteExportTheme(
  style: RouteExportStyle,
  theme: RouteExportTheme,
): RouteExportStyle {
  return {
    ...style,
    strokeColor: theme.strokeColor,
    casingColor: theme.casingColor,
  };
}

export const ROUTE_WIDTH_OPTIONS = [
  { label: "Thin", value: 4 },
  { label: "Medium", value: 8 },
  { label: "Thick", value: 14 },
  { label: "Extra", value: 24 },
  { label: "Max", value: 36 },
] as const;

export const ROUTE_STROKE_MIN = 2;
export const ROUTE_STROKE_MAX = 48;
export const ROUTE_STROKE_STEP = 1;

export function clampStrokeWidth(value: number): number {
  const stepped =
    Math.round(value / ROUTE_STROKE_STEP) * ROUTE_STROKE_STEP;
  return Math.min(
    ROUTE_STROKE_MAX,
    Math.max(ROUTE_STROKE_MIN, stepped),
  );
}

export function strokeWidthFromPercent(percent: number): number {
  return clampStrokeWidth(
    ROUTE_STROKE_MIN +
      percent * (ROUTE_STROKE_MAX - ROUTE_STROKE_MIN),
  );
}

export function strokeWidthToPercent(value: number): number {
  const range = ROUTE_STROKE_MAX - ROUTE_STROKE_MIN;
  if (range <= 0) return 0;
  return (clampStrokeWidth(value) - ROUTE_STROKE_MIN) / range;
}

export function casingWidthForStroke(strokeWidth: number): number {
  return Math.round(strokeWidth * 1.5);
}

export function routeMarkerRadii(casingWidth: number, strokeWidth = 8) {
  const base = casingWidth > 0 ? casingWidth : strokeWidth;
  const outer = base * 0.9;
  return { outer, inner: outer * 0.72 };
}

export function calcRouteDistanceForRange(
  points: LatLng[],
  range: RouteRange,
): number {
  const normalized = normalizeRouteRange(range.startPercent, range.endPercent);
  return calcRouteDistanceM(sliceRouteByRange(points, normalized));
}

export function schematicPaddingForSize(size: number): number {
  return Math.round(SCHEMATIC_PADDING * (size / SCHEMATIC_SIZE));
}

export function scaleExportStyle(
  style: RouteExportStyle,
  canvasWidth = SCHEMATIC_EXPORT_SIZE,
  canvasHeight = SCHEMATIC_EXPORT_SIZE,
): RouteExportStyle {
  const scale = Math.min(canvasWidth, canvasHeight) / SCHEMATIC_SIZE;
  const casingWidth = effectiveCasingWidth(style) * scale;

  return {
    ...style,
    strokeWidth: style.strokeWidth * scale,
    casingWidth,
  };
}

function decimateRoute<T extends LatLng>(points: T[], maxPoints: number): T[] {
  if (points.length <= maxPoints) return points;

  const result: T[] = [];
  const step = (points.length - 1) / (maxPoints - 1);

  for (let index = 0; index < maxPoints; index += 1) {
    const pointIndex = Math.min(
      points.length - 1,
      Math.round(index * step),
    );
    result.push(points[pointIndex]);
  }

  return result;
}

export function normalizeRouteRange(start: number, end: number): RouteRange {
  let startPercent = clampPercent(start);
  let endPercent = clampPercent(end);

  if (startPercent > endPercent) {
    [startPercent, endPercent] = [endPercent, startPercent];
  }

  if (endPercent - startPercent < MIN_RANGE_PERCENT) {
    endPercent = Math.min(1, startPercent + MIN_RANGE_PERCENT);
    if (endPercent - startPercent < MIN_RANGE_PERCENT) {
      startPercent = Math.max(0, endPercent - MIN_RANGE_PERCENT);
    }
  }

  return { startPercent, endPercent };
}

export function routeRecordedAtForPercent(
  recordedAtTimes: number[],
  percent: number,
): number | null {
  if (recordedAtTimes.length === 0) return null;
  if (recordedAtTimes.length === 1) return recordedAtTimes[0];

  const clamped = Math.max(0, Math.min(1, percent));
  const index = clamped * (recordedAtTimes.length - 1);
  const lower = Math.floor(index);
  const upper = Math.ceil(index);

  if (lower === upper) return recordedAtTimes[lower];

  const fraction = index - lower;
  return (
    recordedAtTimes[lower] +
    (recordedAtTimes[upper] - recordedAtTimes[lower]) * fraction
  );
}

export function sliceRouteByRange<T extends LatLng>(
  points: T[],
  range: RouteRange,
): T[] {
  if (points.length === 0) return [];
  if (points.length === 1) return points;

  const startIndex = Math.round(range.startPercent * (points.length - 1));
  const endIndex = Math.round(range.endPercent * (points.length - 1));
  const from = Math.min(startIndex, endIndex);
  const to = Math.max(startIndex, endIndex);

  return points.slice(from, to + 1);
}

export function projectRouteToSchematic(
  points: LatLng[],
  canvasWidth = SCHEMATIC_SIZE,
  canvasHeight = canvasWidth,
  padding = schematicPaddingForSize(Math.min(canvasWidth, canvasHeight)),
): SchematicPoint[] {
  if (points.length === 0) return [];

  let minLat = points[0].latitude;
  let maxLat = points[0].latitude;
  let minLng = points[0].longitude;
  let maxLng = points[0].longitude;

  for (const point of points) {
    minLat = Math.min(minLat, point.latitude);
    maxLat = Math.max(maxLat, point.latitude);
    minLng = Math.min(minLng, point.longitude);
    maxLng = Math.max(maxLng, point.longitude);
  }

  const avgLatRad = (((minLat + maxLat) / 2) * Math.PI) / 180;
  const cosLat = Math.cos(avgLatRad);

  const projected = points.map((point) => ({
    x: (point.longitude - minLng) * cosLat,
    y: maxLat - point.latitude,
  }));

  let minX = projected[0].x;
  let maxX = projected[0].x;
  let minY = projected[0].y;
  let maxY = projected[0].y;

  for (const point of projected) {
    minX = Math.min(minX, point.x);
    maxX = Math.max(maxX, point.x);
    minY = Math.min(minY, point.y);
    maxY = Math.max(maxY, point.y);
  }

  const spanX = Math.max(maxX - minX, 1e-6);
  const spanY = Math.max(maxY - minY, 1e-6);
  const innerWidth = canvasWidth - padding * 2;
  const innerHeight = canvasHeight - padding * 2;
  const scale = Math.min(innerWidth / spanX, innerHeight / spanY);
  const offsetX = padding + (innerWidth - spanX * scale) / 2;
  const offsetY = padding + (innerHeight - spanY * scale) / 2;

  return projected.map((point) => ({
    x: offsetX + (point.x - minX) * scale,
    y: offsetY + (point.y - minY) * scale,
  }));
}

export function buildSvgPathD(
  points: SchematicPoint[],
  options?: { snapToHalfPixel?: boolean },
): string {
  if (points.length === 0) return "";

  const [first, ...rest] = points;
  const move = `M ${formatCoord(first.x, options?.snapToHalfPixel)} ${formatCoord(first.y, options?.snapToHalfPixel)}`;
  const lines = rest
    .map(
      (point) =>
        `L ${formatCoord(point.x, options?.snapToHalfPixel)} ${formatCoord(point.y, options?.snapToHalfPixel)}`,
    )
    .join(" ");

  return lines.length > 0 ? `${move} ${lines}` : move;
}

export function buildRoutePaths(
  points: LatLng[],
  range: RouteRange,
  options?: {
    includeContext?: boolean;
    size?: number;
    width?: number;
    height?: number;
    padding?: number;
    snapToHalfPixel?: boolean;
    maxPoints?: number;
  },
): {
  selectedPathD: string;
  contextPathD: string | null;
  startPoint: SchematicPoint | null;
  endPoint: SchematicPoint | null;
  canvasWidth: number;
  canvasHeight: number;
} {
  const canvasWidth = options?.width ?? options?.size ?? SCHEMATIC_SIZE;
  const canvasHeight = options?.height ?? options?.size ?? SCHEMATIC_SIZE;
  const padding =
    options?.padding ??
    schematicPaddingForSize(Math.min(canvasWidth, canvasHeight));
  const pathOptions = { snapToHalfPixel: options?.snapToHalfPixel ?? false };
  const maxPoints = options?.maxPoints ?? Number.POSITIVE_INFINITY;
  const sourcePoints =
    maxPoints < Number.POSITIVE_INFINITY
      ? decimateRoute(points, maxPoints)
      : points;
  const selectedSlice = sliceRouteByRange(sourcePoints, range);

  if (options?.includeContext && sourcePoints.length > 1) {
    const fullProjected = projectRouteToSchematic(
      sourcePoints,
      canvasWidth,
      canvasHeight,
      padding,
    );
    const startIndex = Math.round(
      range.startPercent * (sourcePoints.length - 1),
    );
    const endIndex = Math.round(range.endPercent * (sourcePoints.length - 1));
    const from = Math.min(startIndex, endIndex);
    const to = Math.max(startIndex, endIndex);
    const selectedProjected = fullProjected.slice(from, to + 1);

    return {
      selectedPathD: buildSvgPathD(selectedProjected, pathOptions),
      contextPathD: buildSvgPathD(fullProjected, pathOptions),
      startPoint: selectedProjected[0] ?? null,
      endPoint: selectedProjected.at(-1) ?? null,
      canvasWidth,
      canvasHeight,
    };
  }

  const selectedProjected = projectRouteToSchematic(
    selectedSlice,
    canvasWidth,
    canvasHeight,
    padding,
  );

  return {
    selectedPathD: buildSvgPathD(selectedProjected, pathOptions),
    contextPathD: null,
    startPoint: selectedProjected[0] ?? null,
    endPoint: selectedProjected.at(-1) ?? null,
    canvasWidth,
    canvasHeight,
  };
}

export function calcRouteDistanceM(points: LatLng[]): number {
  if (points.length < 2) return 0;

  let total = 0;
  for (let index = 1; index < points.length; index += 1) {
    const prev = points[index - 1];
    const curr = points[index];
    total += haversineM(
      prev.latitude,
      prev.longitude,
      curr.latitude,
      curr.longitude,
    );
  }

  return total;
}

function clampPercent(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(1, value));
}

function formatCoord(value: number, snapToHalfPixel = false): string {
  const normalized = snapToHalfPixel ? Math.round(value * 2) / 2 : value;
  return normalized.toFixed(snapToHalfPixel ? 1 : 2);
}

function haversineM(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const earthRadiusM = 6_371_000;
  const dLat = toRadians(lat2 - lat1);
  const dLon = toRadians(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRadians(lat1)) *
      Math.cos(toRadians(lat2)) *
      Math.sin(dLon / 2) ** 2;

  return earthRadiusM * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function toRadians(value: number): number {
  return (value * Math.PI) / 180;
}
