import Ionicons from "@expo/vector-icons/Ionicons";
import * as Location from "expo-location";
import {
    useCallback,
    useEffect,
    useRef,
    useState,
    type RefObject,
} from "react";
import {
    ActivityIndicator,
    Alert,
    AppState,
    Linking,
    Platform,
    Pressable,
    StyleSheet,
    View,
} from "react-native";
import MapView, { Marker } from "react-native-maps";
import {
    useSafeAreaInsets,
} from "react-native-safe-area-context";

import { RoutePolyline } from "@/components/route-polyline";
import { GlassActionButton } from "@/components/glass-action-button";
import { GlassStatusBarScrim } from "@/components/glass-status-bar-scrim";
import { MapLocationHeader } from "@/components/map-location-header";
import { MapNowPlayingStrip } from "@/components/map-now-playing-strip";
import { useRouter } from "expo-router";

import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useTabBarBottomInset } from "@/hooks/use-tab-bar-bottom-inset";

import {
    addRoutePoint,
    createJourney,
    finishJourney,
    getActiveJourney,
    getRoutePoints,
    saveJourneyWeather,
} from "@/lib/journeys";
import {
    ensureBackgroundLocationPermission,
    startBackgroundLocationTracking,
    stopBackgroundLocationTracking,
    subscribeToLocationUpdates,
} from "@/lib/location-tracking";
import { getMapAppearanceProps } from "@/lib/map-appearance";
import { reverseGeocodeStreetAddress } from "@/lib/geocoding";
import { accuracyPrefToExpo, getAppSettings } from "@/lib/settings";
import { fetchWeatherSnapshot } from "@/lib/weather";
import { useDrivingStore } from "@/stores/driving-store";
import { useNowPlayingSyncStore } from "@/stores/now-playing-sync-store";
import type { LiveRoutePoint } from "@/types/database";

const DEFAULT_REGION = {
  latitude: -36.8485,
  longitude: 174.7633,
  latitudeDelta: 0.05,
  longitudeDelta: 0.05,
};

const RECORDING_CAMERA = {
  pitch: 45,
  zoom: 18,
  altitude: 350,
  animationDuration: 350,
} as const;

const IDLE_CAMERA = {
  zoom: 15,
  altitude: 1200,
} as const;

function recordingCamera(
  center: { latitude: number; longitude: number },
  heading?: number | null,
) {
  return {
    center,
    pitch: RECORDING_CAMERA.pitch,
    ...(Platform.OS === "ios"
      ? { altitude: RECORDING_CAMERA.altitude }
      : { zoom: RECORDING_CAMERA.zoom }),
    ...(heading != null && heading >= 0 ? { heading } : {}),
  };
}

function updateRecordingCamera(
  mapRef: RefObject<MapView | null>,
  newLocation: Location.LocationObject,
) {
  const { latitude, longitude, heading } = newLocation.coords;
  mapRef.current?.animateCamera(
    recordingCamera({ latitude, longitude }, heading),
    { duration: RECORDING_CAMERA.animationDuration },
  );
}

function resetMapCamera(
  mapRef: RefObject<MapView | null>,
  currentLocation: Location.LocationObject,
) {
  mapRef.current?.animateCamera(
    {
      center: {
        latitude: currentLocation.coords.latitude,
        longitude: currentLocation.coords.longitude,
      },
      pitch: 0,
      heading: 0,
      ...(Platform.OS === "ios"
        ? { altitude: IDLE_CAMERA.altitude }
        : { zoom: IDLE_CAMERA.zoom }),
    },
    { duration: RECORDING_CAMERA.animationDuration },
  );
}

export default function HomeScreen() {
  const router = useRouter();
  const colorScheme = useColorScheme();
  const insets = useSafeAreaInsets();
  const tabBarBottomInset = useTabBarBottomInset(8);
  const tint = Colors[colorScheme ?? "light"].tint;

  const [location, setLocation] = useState<Location.LocationObject | null>(
    null,
  );
  const [streetAddress, setStreetAddress] = useState<string | null>(null);
  const [currentWeather, setCurrentWeather] = useState<{
    tempC: number;
    icon: string;
  } | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const mapRef = useRef<MapView>(null);
  const isBusyRef = useRef(false);
  const locationRef = useRef<Location.LocationObject | null>(null);
  const followsLocationRef = useRef(true);
  const isProgrammaticMoveRef = useRef(false);

  const [followsLocation, setFollowsLocation] = useState(true);
  const [isStarting, setIsStarting] = useState(false);
  const [isStopping, setIsStopping] = useState(false);

  const isRecording = useDrivingStore((s) => s.isRecording);
  const route = useDrivingStore((s) => s.route);
  const playback = useNowPlayingSyncStore((s) => s.playback);
  const startRecording = useDrivingStore((s) => s.startRecording);
  const stopRecording = useDrivingStore((s) => s.stopRecording);
  const restoreRecording = useDrivingStore((s) => s.restoreRecording);

  function markProgrammaticMove() {
    isProgrammaticMoveRef.current = true;
    setTimeout(() => {
      isProgrammaticMoveRef.current = false;
    }, RECORDING_CAMERA.animationDuration + 100);
  }

  const moveRecordingCamera = useCallback(
    (newLocation: Location.LocationObject) => {
      isProgrammaticMoveRef.current = true;
      setTimeout(() => {
        isProgrammaticMoveRef.current = false;
      }, RECORDING_CAMERA.animationDuration + 100);
      updateRecordingCamera(mapRef, newLocation);
    },
    [],
  );

  function moveResetCamera(currentLocation: Location.LocationObject) {
    markProgrammaticMove();
    resetMapCamera(mapRef, currentLocation);
  }

  function disableMapFollow() {
    if (!followsLocationRef.current) return;
    followsLocationRef.current = false;
    setFollowsLocation(false);
  }

  function enableMapFollow() {
    followsLocationRef.current = true;
    setFollowsLocation(true);
  }

  function handleRecenter() {
    const current = locationRef.current ?? location;
    if (!current) return;
    enableMapFollow();
    if (isRecording) {
      moveRecordingCamera(current);
    }
  }

  async function refreshCurrentLocation() {
    const settings = await getAppSettings();
    const current = await Location.getCurrentPositionAsync({
      accuracy: accuracyPrefToExpo(settings.locationAccuracy),
    });
    locationRef.current = current;
    setLocation(current);
    return current;
  }

  async function ensureBackgroundPermissionForRecording(): Promise<boolean> {
    const existing = await Location.getBackgroundPermissionsAsync();
    if (existing.status === "granted") return true;

    if (Platform.OS === "android") {
      await new Promise<void>((resolve) => {
        Alert.alert(
          "Background location",
          'To record while the screen is off or you use other apps, allow location "All the time" on the next screen.',
          [{ text: "Continue", onPress: () => resolve() }],
        );
      });
    }

    const granted = await ensureBackgroundLocationPermission();
    if (!granted) {
      Alert.alert(
        "Background location required",
        'Please allow "Always" location access in Settings to record in the background.',
        [
          { text: "Cancel", style: "cancel" },
          { text: "Open Settings", onPress: () => Linking.openSettings() },
        ],
      );
    }
    return granted;
  }

  async function restoreActiveJourneyIfNeeded(options?: {
    skipPermissionCheck?: boolean;
  }) {
    if (useDrivingStore.getState().isRecording) return;

    const active = await getActiveJourney();
    if (!active) return;

    if (!options?.skipPermissionCheck) {
      const bgGranted = await ensureBackgroundPermissionForRecording();
      if (!bgGranted) {
        setErrorMsg("Background location is required to resume recording.");
        return;
      }
    }

    const points = await getRoutePoints(active.id);
    const liveRoute: LiveRoutePoint[] = points.map((p) => ({
      latitude: p.latitude,
      longitude: p.longitude,
      accuracy: p.accuracy,
      timestamp: p.recordedAt,
    }));

    restoreRecording(active.id, liveRoute);
    await startBackgroundLocationTracking(active.id);
  }

  async function handleStartStop() {
    if (isBusyRef.current) return;

    if (isRecording) {
      isBusyRef.current = true;
      setIsStopping(true);

      const journeyId = useDrivingStore.getState().currentJourneyId;

      try {
        await stopBackgroundLocationTracking();

        if (journeyId) {
          const finished = await finishJourney(journeyId);
          stopRecording();
          enableMapFollow();
          if (locationRef.current) {
            moveResetCamera(locationRef.current);
          }
          if (finished) {
            router.push({
              pathname: "/summary/[id]",
              params: { id: finished.id.toString() },
            });
          }
        } else {
          stopRecording();
        }
      } catch {
        stopRecording();
        setErrorMsg("Failed to save journey.");
      } finally {
        setIsStopping(false);
        isBusyRef.current = false;
      }
      return;
    }

    isBusyRef.current = true;
    setIsStarting(true);

    try {
      setErrorMsg(null);

      const bgGranted = await ensureBackgroundPermissionForRecording();
      if (!bgGranted) return;

      const existing = await getActiveJourney();
      if (existing) {
        await restoreActiveJourneyIfNeeded({ skipPermissionCheck: true });
        return;
      }

      const freshLocation = await refreshCurrentLocation();
      const journey = await createJourney();

      const firstPoint: LiveRoutePoint = {
        latitude: freshLocation.coords.latitude,
        longitude: freshLocation.coords.longitude,
        accuracy: freshLocation.coords.accuracy,
        timestamp: freshLocation.timestamp,
      };

      enableMapFollow();
      startRecording(journey.id, [firstPoint]);

      await startBackgroundLocationTracking(journey.id);
      moveRecordingCamera(freshLocation);

      await addRoutePoint(journey.id, {
        latitude: firstPoint.latitude,
        longitude: firstPoint.longitude,
        accuracy: firstPoint.accuracy,
        altitude: freshLocation.coords.altitude ?? null,
        speed: freshLocation.coords.speed ?? null,
        recordedAt: firstPoint.timestamp,
      });

      const weather = await fetchWeatherSnapshot(
        freshLocation.coords.latitude,
        freshLocation.coords.longitude,
      );
      if (weather) {
        await saveJourneyWeather(journey.id, weather);
      }
    } catch {
      await stopBackgroundLocationTracking();
      stopRecording();
      setErrorMsg("Failed to start journey.");
    } finally {
      setIsStarting(false);
      isBusyRef.current = false;
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function bootstrap() {
      try {
        let { status } = await Location.getForegroundPermissionsAsync();
        if (status !== "granted") {
          const result = await Location.requestForegroundPermissionsAsync();
          status = result.status;
        }
        if (status !== "granted") {
          if (!cancelled) {
            setErrorMsg(
              "Location permission is required to show your position.",
            );
          }
          return;
        }

        await refreshCurrentLocation();
        if (cancelled) return;
        await restoreActiveJourneyIfNeeded();
      } catch {
        if (!cancelled) setErrorMsg("Failed to get location.");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    bootstrap();
    return () => {
      cancelled = true;
    };
    // Mount-only bootstrap.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 订阅后台任务推送的位置，只负责 UI（地图、相机）
  useEffect(() => {
    return subscribeToLocationUpdates((newLocation) => {
      if (!useDrivingStore.getState().isRecording) return;

      locationRef.current = newLocation;
      setLocation(newLocation);

      if (followsLocationRef.current) {
        moveRecordingCamera(newLocation);
      }
    });
  }, [moveRecordingCamera]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (nextState) => {
      if (nextState !== "active") return;
      if (useDrivingStore.getState().isRecording) return;
      refreshCurrentLocation().catch(() => {
        setErrorMsg("Failed to get location.");
      });
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (!location) return;

    let cancelled = false;
    const { latitude, longitude } = location.coords;

    const timer = setTimeout(async () => {
      const [address, weather] = await Promise.all([
        reverseGeocodeStreetAddress({ latitude, longitude }),
        fetchWeatherSnapshot(latitude, longitude),
      ]);

      if (cancelled) return;

      setStreetAddress(address);
      if (weather?.tempC != null) {
        setCurrentWeather({
          tempC: weather.tempC,
          icon: weather.icon ?? "0",
        });
      }
    }, 400);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [
    location?.coords.latitude,
    location?.coords.longitude,
  ]);

  const region = location
    ? {
        latitude: location.coords.latitude,
        longitude: location.coords.longitude,
        latitudeDelta: 0.01,
        longitudeDelta: 0.01,
      }
    : DEFAULT_REGION;

  return (
    <ThemedView style={styles.container}>
      {loading ? (
        <View style={styles.loaderScreen}>
          <ActivityIndicator size="large" color={tint} />
        </View>
      ) : (
        <MapView
          key={colorScheme ?? "light"}
          ref={mapRef}
          style={[
            styles.map,
            {
              top: -insets.top,
              bottom: 0,
            },
          ]}
          {...getMapAppearanceProps(colorScheme)}
          initialRegion={region}
          {...(followsLocation && !isRecording ? { region } : {})}
          showsUserLocation={!isRecording}
          rotateEnabled={isRecording}
          pitchEnabled={isRecording}
          onPanDrag={disableMapFollow}
          onRegionChangeComplete={() => {
            if (!isRecording) return;
            if (isProgrammaticMoveRef.current) return;
            disableMapFollow();
          }}
        >
          {location && !isRecording && (
            <Marker
              coordinate={{
                latitude: location.coords.latitude,
                longitude: location.coords.longitude,
              }}
              title="You are here"
            />
          )}
          {location && isRecording && (
            <Marker
              coordinate={{
                latitude: location.coords.latitude,
                longitude: location.coords.longitude,
              }}
              anchor={{ x: 0.5, y: 0.5 }}
              flat
              image={require("@/assets/images/up-arrow.png")}
            />
          )}
          {route.length >= 2 && (
            <RoutePolyline
              key={route.length}
              coordinates={route.map((p) => ({
                latitude: p.latitude,
                longitude: p.longitude,
              }))}
            />
          )}
        </MapView>
      )}

      <GlassStatusBarScrim topInset={insets.top} />

      <View style={styles.overlay} pointerEvents="box-none">
        {location && !loading && (
          <View
            style={[styles.infoPanelAnchor, { top: insets.top + 8 }]}
            pointerEvents="box-none"
          >
            {playback?.isPlaying ? (
              <MapNowPlayingStrip
                title={playback.track.title}
                artist={playback.track.artist}
                onPress={() => router.push("/(tabs)/now-playing")}
              />
            ) : null}
            <MapLocationHeader
              weather={currentWeather}
              address={streetAddress}
              recordingPoints={isRecording ? route.length : undefined}
              isDark={colorScheme === "dark"}
            />
          </View>
        )}

        <View style={[styles.bottomBar, { paddingBottom: tabBarBottomInset }]}>
          {!followsLocation && location && !loading ? (
            <View style={styles.recenterRow}>
              <Pressable
                style={[
                  styles.recenterButton,
                  {
                    backgroundColor:
                      colorScheme === "dark" ? "#1f2937" : "#ffffff",
                  },
                ]}
                onPress={handleRecenter}
              >
                <Ionicons name="locate" size={22} color={tint} />
              </Pressable>
            </View>
          ) : null}

          {errorMsg ? (
            <View
              style={[
                styles.errorBanner,
                {
                  backgroundColor:
                    colorScheme === "dark" ? "#5c1a1a" : "#fde8e8",
                },
              ]}
              pointerEvents="none"
            >
              <ThemedText
                style={[
                  styles.errorText,
                  { color: colorScheme === "dark" ? "#fecaca" : "#991b1b" },
                ]}
              >
                {errorMsg}
              </ThemedText>
            </View>
          ) : null}

          <GlassActionButton
            label={
              isStopping
                ? "Stopping..."
                : isStarting
                  ? "Starting..."
                  : isRecording
                    ? "Stop Driving"
                    : "Start Driving"
            }
            onPress={handleStartStop}
            disabled={(!location && !isRecording) || isStarting || isStopping}
            color={isRecording ? "#dc2626" : tint}
          />
        </View>
      </View>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  map: {
    ...StyleSheet.absoluteFill,
  },
  overlay: {
    ...StyleSheet.absoluteFill,
    zIndex: 10,
  },
  loaderScreen: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  infoPanelAnchor: {
    position: "absolute",
    left: 16,
    right: 16,
    alignItems: "flex-start",
    zIndex: 1,
    gap: 8,
  },
  recenterRow: {
    flexDirection: "row",
    justifyContent: "flex-end",
  },
  recenterButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.2,
    shadowRadius: 2,
    elevation: 3,
  },
  errorBanner: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
  },
  errorText: {
    textAlign: "center",
    fontWeight: "600",
  },
  bottomBar: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    paddingHorizontal: 16,
    paddingTop: 8,
    gap: 12,
  },
});
