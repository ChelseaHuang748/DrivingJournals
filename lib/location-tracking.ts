import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Location from 'expo-location';
import * as TaskManager from 'expo-task-manager';

import { headlessLyricsSync } from '@/lib/lyrics/headless-lyrics-sync';
import { addRoutePoint } from '@/lib/journeys';
import { accuracyPrefToExpo, getAppSettings } from '@/lib/settings';
import { useDrivingStore } from '@/stores/driving-store';
import type { LiveRoutePoint } from '@/types/database';

export const BACKGROUND_LOCATION_TASK = 'background-location-task';
const ACTIVE_JOURNEY_KEY = 'active_journey_id_for_location';

export async function isJourneyRecordingActive(): Promise<boolean> {
  const journeyIdRaw = await AsyncStorage.getItem(ACTIVE_JOURNEY_KEY);
  const journeyId = journeyIdRaw ? Number(journeyIdRaw) : NaN;
  return Number.isFinite(journeyId);
}

type LocationListener = (location: Location.LocationObject) => void;
const listeners = new Set<LocationListener>();

/** UI 订阅位置更新（任务回调里不能 setState） */
export function subscribeToLocationUpdates(listener: LocationListener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function notifyListeners(location: Location.LocationObject) {
  for (const listener of listeners) {
    listener(location);
  }
}

async function persistRoutePoint(
  journeyId: number,
  location: Location.LocationObject,
): Promise<void> {
  const point: LiveRoutePoint = {
    latitude: location.coords.latitude,
    longitude: location.coords.longitude,
    accuracy: location.coords.accuracy,
    timestamp: location.timestamp,
  };

  useDrivingStore.getState().appendRoutePoint(point);

  await addRoutePoint(journeyId, {
    latitude: point.latitude,
    longitude: point.longitude,
    accuracy: point.accuracy,
    altitude: location.coords.altitude ?? null,
    speed: location.coords.speed ?? null,
    recordedAt: point.timestamp,
  });
}

// 必须在模块顶层注册，不能放在组件里
TaskManager.defineTask(BACKGROUND_LOCATION_TASK, async ({ data, error }) => {
  if (error) {
    console.error('Background location task error:', error);
    return;
  }

  const locations = (data as { locations?: Location.LocationObject[] } | undefined)
    ?.locations;
  if (!locations?.length) return;

  const journeyIdRaw = await AsyncStorage.getItem(ACTIVE_JOURNEY_KEY);
  const journeyId = journeyIdRaw ? Number(journeyIdRaw) : NaN;
  if (!Number.isFinite(journeyId)) return;

  for (const location of locations) {
    try {
      await persistRoutePoint(journeyId, location);
      notifyListeners(location);
    } catch (err) {
      console.error('Failed to save background route point:', err);
    }
  }

  try {
    await headlessLyricsSync();
  } catch (err) {
    console.warn('Background lyrics sync failed:', err);
  }
});

async function setActiveJourneyForTracking(journeyId: number | null): Promise<void> {
  if (journeyId == null) {
    await AsyncStorage.removeItem(ACTIVE_JOURNEY_KEY);
    return;
  }
  await AsyncStorage.setItem(ACTIVE_JOURNEY_KEY, String(journeyId));
}

/** 先前台、再后台权限 */
export async function ensureBackgroundLocationPermission(): Promise<boolean> {
  const foreground = await Location.getForegroundPermissionsAsync();
  if (foreground.status !== 'granted') {
    const requested = await Location.requestForegroundPermissionsAsync();
    if (requested.status !== 'granted') return false;
  }

  const background = await Location.getBackgroundPermissionsAsync();
  if (background.status === 'granted') return true;

  const requested = await Location.requestBackgroundPermissionsAsync();
  return requested.status === 'granted';
}

export async function startBackgroundLocationTracking(
  journeyId: number,
): Promise<void> {
  await setActiveJourneyForTracking(journeyId);

  const settings = await getAppSettings();
  const started = await Location.hasStartedLocationUpdatesAsync(
    BACKGROUND_LOCATION_TASK,
  );
  if (started) {
    await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
  }

  await Location.startLocationUpdatesAsync(BACKGROUND_LOCATION_TASK, {
    accuracy: accuracyPrefToExpo(settings.locationAccuracy),
    timeInterval: settings.timeInterval,
    distanceInterval: settings.distanceInterval,
    showsBackgroundLocationIndicator: true,
    foregroundService: {
      notificationTitle: 'Recording journey',
      notificationBody: 'DrivingJournal is tracking your route',
      notificationColor: '#F97316',
    },
  });
}

export async function stopBackgroundLocationTracking(): Promise<void> {
  const started = await Location.hasStartedLocationUpdatesAsync(
    BACKGROUND_LOCATION_TASK,
  );
  if (started) {
    await Location.stopLocationUpdatesAsync(BACKGROUND_LOCATION_TASK);
  }
  await setActiveJourneyForTracking(null);
}