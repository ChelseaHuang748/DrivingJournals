export type JourneyStatus = "active" | "completed" | "cancelled";

export type Journey = {
  id: number;
  title: string | null;
  startedAt: number;
  endedAt: number | null;
  status: JourneyStatus;
  distanceM: number | null;
  notes: string | null;
  createdAt: number;
  updatedAt: number;
};

export type RoutePoint = {
  id: number;
  journeyId: number;
  latitude: number;
  longitude: number;
  accuracy: number | null;
  altitude: number | null;
  speed: number | null;
  recordedAt: number;
};

export type RoutePointInput = Omit<RoutePoint, "id" | "journeyId">;

export type MediaType = "youtube" | "image";

export type JourneyMedia = {
  id: number;
  journeyId: number;
  type: MediaType;
  sortOrder: number;
  createdAt: number;
  url: string | null;
  localUri: string | null;
  caption: string | null;
  youtubeId: string | null;
  mimeType: string | null;
  width: number | null;
  height: number | null;
};

export type JourneyWeather = {
  id: number;
  journeyId: number;
  fetchedAt: number;
  source: string;
  tempC: number | null;
  feelsLikeC: number | null;
  condition: string | null;
  description: string | null;
  humidity: number | null;
  windSpeed: number | null;
  windDeg: number | null;
  precipMm: number | null;
  visibilityM: number | null;
  icon: string | null;
  latitude: number;
  longitude: number;
  rawJson: string | null;
};

export type WeatherSnapshotInput = Omit<JourneyWeather, "id" | "journeyId">;

export type LiveRoutePoint = {
  latitude: number;
  longitude: number;
  accuracy: number | null;
  timestamp: number;
};
