import { useLocalSearchParams, Stack } from "expo-router";
import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import {
    ActivityIndicator,
    Pressable,
    StyleSheet,
    View,
} from "react-native";
import MapView, { Marker, type Region } from "react-native-maps";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { GlassBackButton, getGlassBackButtonTop } from "@/components/glass-back-button";
import { GlassStatusBarScrim } from "@/components/glass-status-bar-scrim";
import {
  JourneyDetailPanel,
  getJourneyPanelMapEdgePadding,
  type JourneyPanelSnap,
} from "@/components/journey-detail-panel";
import { RouteExportSheet } from "@/components/route-export-sheet";
import { RoutePolyline } from "@/components/route-polyline";
import { WeatherCard } from "@/components/weather-card";

import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { formatDateAndTime, formatDistance, formatDuration } from "@/lib/format";
import { buildJourneyRouteTitle } from "@/lib/geocoding";
import {
    getJourneyById,
    getJourneyWeather,
    getRoutePoints,
    updateJourneyTitle,
} from "@/lib/journeys";
import { getMapAppearanceProps } from "@/lib/map-appearance";
import type { Journey, JourneyWeather, RoutePoint } from "@/types/database";

const DEFAULT_REGION = {
  latitude: -36.8485,
  longitude: 174.7633,
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
};

const MAP_EDGE_PADDING = { top: 56, right: 56, bottom: 56, left: 56 };

type Coordinate = { latitude: number; longitude: number };

function regionFromCoordinates(coordinates: Coordinate[]): Region {
  if (coordinates.length === 0) return DEFAULT_REGION;
  if (coordinates.length === 1) {
    return {
      latitude: coordinates[0].latitude,
      longitude: coordinates[0].longitude,
      latitudeDelta: 0.01,
      longitudeDelta: 0.01,
    };
  }

  let minLat = coordinates[0].latitude;
  let maxLat = coordinates[0].latitude;
  let minLng = coordinates[0].longitude;
  let maxLng = coordinates[0].longitude;

  for (const { latitude, longitude } of coordinates) {
    minLat = Math.min(minLat, latitude);
    maxLat = Math.max(maxLat, latitude);
    minLng = Math.min(minLng, longitude);
    maxLng = Math.max(maxLng, longitude);
  }

  const latitudeDelta = Math.max((maxLat - minLat) * 1.35, 0.005);
  const longitudeDelta = Math.max((maxLng - minLng) * 1.35, 0.005);

  return {
    latitude: (minLat + maxLat) / 2,
    longitude: (minLng + maxLng) / 2,
    latitudeDelta,
    longitudeDelta,
  };
}

function fitMapToRoute(
  mapRef: RefObject<MapView | null>,
  coordinates: Coordinate[],
  edgePadding = MAP_EDGE_PADDING,
) {
  if (coordinates.length === 0) return;

  if (coordinates.length === 1) {
    mapRef.current?.animateToRegion(regionFromCoordinates(coordinates), 250);
    return;
  }

  mapRef.current?.fitToCoordinates(coordinates, {
    edgePadding,
    animated: true,
  });
}

export default function JourneyDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const journeyId = Number(id);
  const insets = useSafeAreaInsets();

  const colorScheme = useColorScheme();
  const theme = Colors[colorScheme ?? "light"];
  const tint = theme.tint;
  const metaColor = colorScheme === "dark" ? "#9ca3af" : "#6b7280";
  const statusBarStyle = colorScheme === "dark" ? "light" : "dark";
  const mapRef = useRef<MapView>(null);

  const [journey, setJourney] = useState<Journey | null>(null);
  const [points, setPoints] = useState<RoutePoint[]>([]);
  const [weather, setWeather] = useState<JourneyWeather | null>(null);
  const [routeTitle, setRouteTitle] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [mapReady, setMapReady] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [containerHeight, setContainerHeight] = useState(0);
  const [exportOpen, setExportOpen] = useState(false);

  useEffect(() => {
    async function load() {
      if (!journeyId || Number.isNaN(journeyId)) {
        setErrorMsg("Invalid journey.");
        setLoading(false);
        return;
      }

      try {
        setRouteTitle(null);
        const [journeyData, routePoints, weatherData] = await Promise.all([
          getJourneyById(journeyId),
          getRoutePoints(journeyId),
          getJourneyWeather(journeyId),
        ]);

        if (!journeyData) {
          setErrorMsg("Journey not found.");
          return;
        }

        setJourney(journeyData);
        setPoints(routePoints);
        setWeather(weatherData);

        if (journeyData.title) {
          setRouteTitle(journeyData.title);
        }
      } catch {
        setErrorMsg("Failed to load journey.");
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [journeyId]);

  useEffect(() => {
    if (points.length === 0) {
      setRouteTitle(null);
      return;
    }

    if (journey?.title) {
      setRouteTitle(journey.title);
      return;
    }

    const start = points[0];
    const end = points.length > 1 ? points[points.length - 1] : null;
    let cancelled = false;

    void buildJourneyRouteTitle(
      { latitude: start.latitude, longitude: start.longitude },
      end ? { latitude: end.latitude, longitude: end.longitude } : null,
    ).then(async (title) => {
      if (cancelled) return;

      setRouteTitle(title);
      await updateJourneyTitle(journeyId, title);
      setJourney((current) =>
        current ? { ...current, title } : current,
      );
    });

    return () => {
      cancelled = true;
    };
  }, [points, journey?.title, journeyId]);

  const fitMapForPanelSnap = useCallback(
    (snap: JourneyPanelSnap) => {
      if (snap === "expanded") return;
      if (!mapReady || points.length === 0 || containerHeight <= 0) return;

      const coordinates = points.map((p) => ({
        latitude: p.latitude,
        longitude: p.longitude,
      }));

      const bottomInset = Math.max(insets.bottom, 26);
      const edgePadding = getJourneyPanelMapEdgePadding(
        containerHeight,
        insets.top,
        bottomInset,
        snap,
      );

      fitMapToRoute(mapRef, coordinates, edgePadding);
    },
    [mapReady, points, containerHeight, insets.top, insets.bottom],
  );

  useEffect(() => {
    if (!mapReady || points.length === 0 || containerHeight <= 0) return;

    const timer = setTimeout(() => {
      fitMapForPanelSnap("middle");
    }, 100);

    return () => clearTimeout(timer);
  }, [mapReady, points, containerHeight, insets.top, insets.bottom, fitMapForPanelSnap]);

  const polylineCoords = points.map((p) => ({
    latitude: p.latitude,
    longitude: p.longitude,
  }));

  const initialRegion = regionFromCoordinates(polylineCoords);

  const start = points[0];
  const end = points.length > 1 ? points[points.length - 1] : null;

  const mapStyle = [
    styles.map,
    {
      top: -insets.top,
      bottom: 0,
    },
  ];

  if (loading) {
    return (
      <>
        <Stack.Screen options={{ statusBarStyle }} />
        <ThemedView style={styles.container}>
          <GlassStatusBarScrim topInset={insets.top} />
          <GlassBackButton top={getGlassBackButtonTop(insets.top)} />
          <View style={styles.centered}>
            <ActivityIndicator size="large" color={tint} />
          </View>
        </ThemedView>
      </>
    );
  }

  if (errorMsg || !journey) {
    return (
      <>
        <Stack.Screen options={{ statusBarStyle }} />
        <ThemedView style={styles.container}>
          <GlassStatusBarScrim topInset={insets.top} />
          <GlassBackButton top={getGlassBackButtonTop(insets.top)} />
          <View style={styles.centered}>
            <ThemedText style={styles.error}>
              {errorMsg ?? "Journey not found."}
            </ThemedText>
          </View>
        </ThemedView>
      </>
    );
  }

  return (
    <>
      <Stack.Screen options={{ statusBarStyle }} />
      <ThemedView
        style={styles.container}
        onLayout={(event) => {
          setContainerHeight(event.nativeEvent.layout.height);
        }}
      >
      <GlassStatusBarScrim topInset={insets.top} />
      <MapView
        key={colorScheme ?? "light"}
        ref={mapRef}
        style={mapStyle}
        {...getMapAppearanceProps(colorScheme)}
        initialRegion={initialRegion}
        onMapReady={() => setMapReady(true)}
        scrollEnabled
        zoomEnabled
      >
        {polylineCoords.length > 1 && (
          <RoutePolyline coordinates={polylineCoords} />
        )}
        {start && (
          <Marker
            coordinate={{
              latitude: start.latitude,
              longitude: start.longitude,
            }}
            title="Start"
            pinColor="green"
          />
        )}
        {end && (
          <Marker
            coordinate={{
              latitude: end.latitude,
              longitude: end.longitude,
            }}
            title="End"
            pinColor="red"
          />
        )}
      </MapView>

      <GlassBackButton top={getGlassBackButtonTop(insets.top)} />

      {containerHeight > 0 ? (
        <JourneyDetailPanel
          containerHeight={containerHeight}
          onSnapChange={fitMapForPanelSnap}
        >
          <ThemedText type="subtitle" style={styles.routeTitle}>
            {routeTitle ?? "Loading route..."}
          </ThemedText>

          <View style={styles.metaRow}>
            <Ionicons name="time-outline" size={14} color={metaColor} />
            <ThemedText style={styles.meta}>
              {formatDateAndTime(journey.startedAt)}
            </ThemedText>
          </View>

          <View style={styles.metaRow}>
            <Ionicons name="timer-outline" size={14} color={metaColor} />
            <ThemedText style={styles.meta}>
              {formatDuration(journey.startedAt, journey.endedAt)}
            </ThemedText>
            <Ionicons
              name="navigate-outline"
              size={14}
              color={metaColor}
              style={styles.metaIconSpaced}
            />
            <ThemedText style={styles.meta}>
              {formatDistance(journey.distanceM)}
            </ThemedText>
          </View>

          {weather ? <WeatherCard weather={weather} /> : null}

          {points.length >= 2 ? (
            <Pressable
              onPress={() => setExportOpen(true)}
              style={({ pressed }) => [
                styles.exportButton,
                pressed && styles.exportButtonPressed,
              ]}
              accessibilityRole="button"
              accessibilityLabel="Export route map"
            >
              <Ionicons name="map-outline" size={18} color={tint} />
              <ThemedText style={[styles.exportButtonText, { color: tint }]}>
                Export route map
              </ThemedText>
            </Pressable>
          ) : null}
        </JourneyDetailPanel>
      ) : null}

      <RouteExportSheet
        visible={exportOpen}
        onClose={() => setExportOpen(false)}
        points={points}
        journeyId={journeyId}
      />
      </ThemedView>
    </>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: StyleSheet.absoluteFill,
  routeTitle: {
    fontSize: 22,
    lineHeight: 28,
    fontWeight: "600",
    marginBottom: 4,
  },
  centered: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 16,
  },
  meta: { fontSize: 14, opacity: 0.8 },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  metaIconSpaced: {
    marginLeft: 8,
  },
  exportButton: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    alignSelf: "flex-start",
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 12,
    backgroundColor: "rgba(249, 115, 22, 0.12)",
  },
  exportButtonPressed: {
    opacity: 0.75,
  },
  exportButtonText: {
    fontSize: 15,
    fontWeight: "600",
  },
  error: { color: "#dc2626", textAlign: "center" },
});
