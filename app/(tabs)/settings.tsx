import * as Location from "expo-location";
import Constants from "expo-constants";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import {
  Alert,
  type AlertButton,
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { Colors } from "@/constants/theme";
import { useSpotifyAuth } from "@/hooks/use-spotify-auth";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useTabBarBottomInset } from "@/hooks/use-tab-bar-bottom-inset";
import { formatDateTime, formatDistance } from "@/lib/format";
import {
  cancelJourney,
  clearAllJourneys,
  getActiveJourney,
  getJourneyStats,
} from "@/lib/journeys";
import {
  exportAndShareBackup,
  importBackupFromUri,
  pickBackupFile,
} from "@/lib/backup/share";
import type { ImportMode } from "@/lib/backup/types";
import { showAppErrorToast, showAppSuccessToast } from "@/lib/toast";
import {
  DISTANCE_INTERVAL_OPTIONS,
  TIME_INTERVAL_OPTIONS,
  LOCATION_ACCURACY_OPTIONS,
  THEME_MODE_OPTIONS,
  LYRICS_LEAD_MAX_SECONDS,
  LYRICS_LEAD_MIN_SECONDS,
  LYRICS_LEAD_STEP_SECONDS,
  formatAccuracyLabel,
  formatLyricsLeadLabel,
  getAppSettings,
  updateAppSettings,
  type AppSettings,
  type ThemeMode,
} from "@/lib/settings";
import { useMusicSettingsStore } from "@/stores/music-settings-store";
import { useThemeStore } from "@/stores/theme-store";
import { useDrivingStore } from "@/stores/driving-store";
import type { Journey } from "@/types/database";
import { stopBackgroundLocationTracking } from "@/lib/location-tracking";

function permissionLabel(status: Location.PermissionStatus | null): string {
  if (status === "granted") return "Granted";
  if (status === "denied") return "Denied";
  return "Not set";
}

function SettingsSection({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <View style={styles.section}>
      <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
        {title}
      </ThemedText>
      <View style={styles.sectionBody}>{children}</View>
    </View>
  );
}

function SettingsRow({ label, value }: { label: string; value?: string }) {
  return (
    <View style={styles.row}>
      <ThemedText>{label}</ThemedText>
      {value ? <ThemedText style={styles.rowValue}>{value}</ThemedText> : null}
    </View>
  );
}

function SettingsEditableRow({
  label,
  value,
  onPress,
}: {
  label: string;
  value?: string;
  onPress: () => void;
}) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const chipBg = isDark ? "#374151" : "#dbeafe";
  const chipColor = Colors.light.tint;

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
    >
      <ThemedText>{label}</ThemedText>
      <View style={[styles.editableChip, { backgroundColor: chipBg }]}>
        <ThemedText style={[styles.editableChipText, { color: chipColor }]}>
          {value ?? "—"}
        </ThemedText>
        <ThemedText style={[styles.editableChevron, { color: chipColor }]}>
          ›
        </ThemedText>
      </View>
    </Pressable>
  );
}

function LyricsLeadAdjuster({
  value,
  onDecrease,
  onIncrease,
}: {
  value: number;
  onDecrease: () => void;
  onIncrease: () => void;
}) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const trackBg = isDark ? "#374151" : "#e5e7eb";
  const canDecrease = value > LYRICS_LEAD_MIN_SECONDS;
  const canIncrease = value < LYRICS_LEAD_MAX_SECONDS;

  return (
    <View style={styles.lyricsLeadContainer}>
      <ThemedText type="defaultSemiBold">Lyrics timing</ThemedText>
      <ThemedText style={styles.lyricsLeadHint}>
        Earlier shows lyrics ahead of the music; later delays them.
      </ThemedText>
      <View style={styles.lyricsLeadRow}>
        <Pressable
          onPress={onDecrease}
          disabled={!canDecrease}
          style={({ pressed }) => [
            styles.lyricsLeadButton,
            { backgroundColor: trackBg },
            !canDecrease && styles.lyricsLeadButtonDisabled,
            pressed && canDecrease && styles.lyricsLeadButtonPressed,
          ]}
        >
          <ThemedText style={styles.lyricsLeadButtonText}>−</ThemedText>
        </Pressable>
        <ThemedText style={styles.lyricsLeadValue}>
          {formatLyricsLeadLabel(value)}
        </ThemedText>
        <Pressable
          onPress={onIncrease}
          disabled={!canIncrease}
          style={({ pressed }) => [
            styles.lyricsLeadButton,
            { backgroundColor: trackBg },
            !canIncrease && styles.lyricsLeadButtonDisabled,
            pressed && canIncrease && styles.lyricsLeadButtonPressed,
          ]}
        >
          <ThemedText style={styles.lyricsLeadButtonText}>+</ThemedText>
        </Pressable>
      </View>
      <ThemedText style={styles.lyricsLeadStep}>
        Step {LYRICS_LEAD_STEP_SECONDS}s
      </ThemedText>
    </View>
  );
}

function ThemeModePicker({
  value,
  onChange,
}: {
  value: ThemeMode;
  onChange: (mode: ThemeMode) => void;
}) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const trackBg = isDark ? "#374151" : "#e5e7eb";

  return (
    <View style={styles.themePickerContainer}>
      <ThemedText type="defaultSemiBold">Theme</ThemedText>
      <View style={[styles.themePickerTrack, { backgroundColor: trackBg }]}>
        {THEME_MODE_OPTIONS.map((option) => {
          const selected = value === option.value;
          return (
            <Pressable
              key={option.value}
              onPress={() => onChange(option.value)}
              style={({ pressed }) => [
                styles.themePickerOption,
                selected && styles.themePickerOptionSelected,
                pressed && !selected && styles.themePickerOptionPressed,
              ]}
            >
              <ThemedText
                style={[
                  styles.themePickerOptionText,
                  selected && styles.themePickerOptionTextSelected,
                ]}
              >
                {option.label}
              </ThemedText>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function SettingsButton({
  label,
  onPress,
  variant = "primary",
}: {
  label: string;
  onPress: () => void;
  variant?: "primary" | "destructive";
}) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";

  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        styles.buttonBase,
        variant === "primary" && {
          backgroundColor: Colors.light.tint,
          opacity: pressed ? 0.85 : 1,
        },
        variant === "destructive" && {
          backgroundColor: isDark ? "#450a0a" : "#fef2f2",
          borderWidth: 1,
          borderColor: isDark ? "#7f1d1d" : "#fecaca",
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      <ThemedText
        type="defaultSemiBold"
        style={[
          styles.buttonLabel,
          variant === "primary" && styles.buttonLabelPrimary,
          variant === "destructive" && styles.buttonLabelDestructive,
        ]}
      >
        {label}
      </ThemedText>
    </Pressable>
  );
}

export default function SettingsScreen() {
  const tabBarBottomInset = useTabBarBottomInset(24);
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const pageBackground = isDark ? "#000000" : "#F2F2F7";
  const cardBackground = isDark ? "#1C1C1E" : "#FFFFFF";

  const isRecording = useDrivingStore((s) => s.isRecording);
  const stopRecording = useDrivingStore((s) => s.stopRecording);
  const setThemeMode = useThemeStore((s) => s.setThemeMode);
  const themeMode = useThemeStore((s) => s.themeMode);
  const lyricsLeadSeconds = useMusicSettingsStore((s) => s.lyricsLeadSeconds);
  const adjustLyricsLead = useMusicSettingsStore((s) => s.adjustLyricsLead);
  const hydrateMusicSettings = useMusicSettingsStore((s) => s.hydrate);
  const {
    isAuthorized: isSpotifyLinked,
    isConnecting: isSpotifyConnecting,
    connectSpotify,
    disconnectSpotify,
    refreshAuthorization,
  } = useSpotifyAuth();

  const [permissionStatus, setPermissionStatus] =
    useState<Location.PermissionStatus | null>(null);
  const [activeJourney, setActiveJourney] = useState<Journey | null>(null);
  const [appSettings, setAppSettings] = useState<AppSettings | null>(null);
  const [stats, setStats] = useState<{
    count: number;
    totalDistanceM: number;
  } | null>(null);
  const [backgroundPermissionStatus, setBackgroundPermissionStatus] =
    useState<Location.PermissionStatus | null>(null);
  const [isBackupBusy, setIsBackupBusy] = useState(false);

  const hydrateTheme = useThemeStore((s) => s.hydrate);

  const loadSettings = useCallback(async () => {
    const [foreground, background] = await Promise.all([
      Location.getForegroundPermissionsAsync(),
      Location.getBackgroundPermissionsAsync(),
    ]);
    setPermissionStatus(foreground.status);
    setBackgroundPermissionStatus(background.status);

    const [active, settings, journeyStats] = await Promise.all([
      getActiveJourney(),
      getAppSettings(),
      getJourneyStats(),
    ]);
    setActiveJourney(active);
    setAppSettings(settings);
    setStats(journeyStats);
    await hydrateMusicSettings();
    await refreshAuthorization();
  }, [hydrateMusicSettings, refreshAuthorization]);

  useFocusEffect(
    useCallback(() => {
      loadSettings();
    }, [loadSettings]),
  );

  async function handleOpenSettings() {
    await Linking.openSettings();
  }

  function handleDiscardActiveJourney() {
    if (!activeJourney) return;

    if (isRecording) {
      Alert.alert(
        "Recording in progress",
        "Please stop recording on the Map tab first.",
      );
      return;
    }

    Alert.alert(
      "Discard unfinished trip?",
      `Started at ${formatDateTime(activeJourney.startedAt)}. This cannot be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Discard",
          style: "destructive",
          onPress: async () => {
            await stopBackgroundLocationTracking();
            await cancelJourney(activeJourney.id);
            stopRecording();
            await loadSettings();
          },
        },
      ],
    );
  }

  function ensureCanImportBackup(): boolean {
    if (isRecording) {
      Alert.alert("Stop recording on the Map tab first.");
      return false;
    }
    if (activeJourney) {
      Alert.alert(
        "Unfinished trip",
        "Finish or discard the unfinished trip before importing a backup.",
      );
      return false;
    }
    return true;
  }

  async function handleExportBackup() {
    if (isBackupBusy) return;

    setIsBackupBusy(true);
    try {
      const { journeyCount } = await exportAndShareBackup();
      showAppSuccessToast(
        journeyCount > 0
          ? `Exported ${journeyCount} ${journeyCount === 1 ? "trip" : "trips"}.`
          : "Backup file created (no completed trips yet).",
      );
    } catch (error) {
      showAppErrorToast(
        error instanceof Error ? error.message : "Failed to export backup.",
      );
    } finally {
      setIsBackupBusy(false);
    }
  }

  async function runImportBackup(mode: ImportMode) {
    if (!ensureCanImportBackup()) return;

    setIsBackupBusy(true);
    try {
      const uri = await pickBackupFile();
      if (!uri) return;

      const result = await importBackupFromUri(uri, mode, {
        importSettings: mode === "replace",
      });

      await Promise.all([
        loadSettings(),
        hydrateTheme(),
        hydrateMusicSettings(),
      ]);

      showAppSuccessToast(
        `Imported ${result.journeysImported} ${
          result.journeysImported === 1 ? "trip" : "trips"
        }.`,
      );
    } catch (error) {
      showAppErrorToast(
        error instanceof Error ? error.message : "Failed to import backup.",
      );
    } finally {
      setIsBackupBusy(false);
    }
  }

  function handleImportBackup() {
    if (isBackupBusy) return;

    Alert.alert(
      "Import backup",
      "Merge adds trips from the file. Replace deletes all current trips first, then restores the backup and settings.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Merge",
          onPress: () => {
            void runImportBackup("merge");
          },
        },
        {
          text: "Replace all",
          style: "destructive",
          onPress: () => {
            Alert.alert(
              "Replace all trips?",
              "This deletes every trip in the app before importing the backup.",
              [
                { text: "Cancel", style: "cancel" },
                {
                  text: "Replace",
                  style: "destructive",
                  onPress: () => {
                    void runImportBackup("replace");
                  },
                },
              ],
            );
          },
        },
      ],
    );
  }

  function handleClearAllData() {
    Alert.alert(
      "Delete all journeys?",
      "All trips, routes, and weather data will be permanently deleted.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete all",
          style: "destructive",
          onPress: async () => {
            if (isRecording) {
              Alert.alert("Stop recording on the Map tab first.");
              return;
            }
            await stopBackgroundLocationTracking();
            await clearAllJourneys();
            stopRecording();
            await loadSettings();
          },
        },
      ],
    );
  }

  function pickDistanceInterval() {
    const buttons: AlertButton[] = [
      ...DISTANCE_INTERVAL_OPTIONS.map((m) => ({
        text: `${m} m`,
        onPress: async () => {
          const next = await updateAppSettings({ distanceInterval: m });
          setAppSettings(next);
        },
      })),
      { text: "Cancel", style: "cancel" },
    ];
    Alert.alert(
      "Distance interval",
      "Record a point after moving at least this far. Applies to the next recording.",
      buttons,
    );
  }

  function pickTimeInterval() {
    const buttons: AlertButton[] = [
      ...TIME_INTERVAL_OPTIONS.map((ms) => ({
        text: `${ms / 1000}s`,
        onPress: async () => {
          const next = await updateAppSettings({ timeInterval: ms });
          setAppSettings(next);
        },
      })),
      { text: "Cancel", style: "cancel" },
    ];
    Alert.alert(
      "Time interval",
      "Minimum time between GPS updates. Applies to the next recording.",
      buttons,
    );
  }

  async function handleThemeChange(mode: ThemeMode) {
    await setThemeMode(mode);
    setAppSettings((prev) => (prev ? { ...prev, themeMode: mode } : prev));
  }

  function pickLocationAccuracy() {
    const buttons: AlertButton[] = [
      ...LOCATION_ACCURACY_OPTIONS.map((option) => ({
        text: option.label,
        onPress: async () => {
          const next = await updateAppSettings({
            locationAccuracy: option.value,
          });
          setAppSettings(next);
        },
      })),
      { text: "Cancel", style: "cancel" },
    ];
    Alert.alert(
      "Location accuracy",
      "Higher accuracy uses more battery. Applies to the next recording.",
      buttons,
    );
  }

  function handleSpotifyPress() {
    if (isSpotifyConnecting) {
      return;
    }

    if (!isSpotifyLinked) {
      connectSpotify();
      return;
    }

    Alert.alert("Spotify", "Your account is linked. Disconnect from Spotify?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Disconnect",
        style: "destructive",
        onPress: () => disconnectSpotify(),
      },
    ]);
  }

  return (
    <ThemedView
      style={styles.container}
      lightColor={pageBackground}
      darkColor={pageBackground}
    >
      <SafeAreaView style={styles.safeArea} edges={["top"]}>
        <ThemedText type="title" style={styles.title}>
          Settings
        </ThemedText>

        <ScrollView
          contentContainerStyle={[
            styles.scroll,
            { paddingBottom: tabBarBottomInset },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <SettingsSection title="Appearance">
            <View style={[styles.card, { backgroundColor: cardBackground }]}>
              <ThemeModePicker value={themeMode} onChange={handleThemeChange} />
            </View>
          </SettingsSection>

          <SettingsSection title="Music">
            <View style={[styles.card, { backgroundColor: cardBackground }]}>
              {isSpotifyLinked ? (
                <Pressable
                  onPress={handleSpotifyPress}
                  style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                >
                  <ThemedText>Spotify</ThemedText>
                  <ThemedText style={styles.rowValue}>Linked</ThemedText>
                </Pressable>
              ) : (
                <SettingsEditableRow
                  label="Spotify"
                  value={isSpotifyConnecting ? "Connecting…" : "Connect"}
                  onPress={handleSpotifyPress}
                />
              )}
              <LyricsLeadAdjuster
                value={lyricsLeadSeconds}
                onDecrease={() => adjustLyricsLead(-LYRICS_LEAD_STEP_SECONDS)}
                onIncrease={() => adjustLyricsLead(LYRICS_LEAD_STEP_SECONDS)}
              />
            </View>
          </SettingsSection>

          <SettingsSection title="Location">
            <View style={[styles.card, { backgroundColor: cardBackground }]}>
              <SettingsRow
                label="Permission (foreground)"
                value={permissionLabel(permissionStatus)}
              />
              <SettingsRow
                label="Permission (background)"
                value={permissionLabel(backgroundPermissionStatus)}
              />
            </View>
            <SettingsButton
              label="Open system settings"
              onPress={handleOpenSettings}
            />
          </SettingsSection>

          <SettingsSection title="Statistics">
            <View style={[styles.card, { backgroundColor: cardBackground }]}>
              <SettingsRow
                label="Total trips"
                value={stats ? String(stats.count) : "—"}
              />
              <SettingsRow
                label="Total distance"
                value={stats ? formatDistance(stats.totalDistanceM) : "—"}
              />
            </View>
          </SettingsSection>

          <SettingsSection title="Recording">
            <View style={[styles.card, { backgroundColor: cardBackground }]}>
              <SettingsEditableRow
                label="Distance interval"
                value={
                  appSettings ? `${appSettings.distanceInterval} m` : undefined
                }
                onPress={pickDistanceInterval}
              />
              <SettingsEditableRow
                label="Time interval"
                value={
                  appSettings
                    ? `${appSettings.timeInterval / 1000}s`
                    : undefined
                }
                onPress={pickTimeInterval}
              />
              <SettingsEditableRow
                label="Location accuracy"
                value={
                  appSettings
                    ? formatAccuracyLabel(appSettings.locationAccuracy)
                    : undefined
                }
                onPress={pickLocationAccuracy}
              />
              <SettingsRow
                label="Status"
                value={isRecording ? "Recording" : "Idle"}
              />
              {activeJourney ? (
                <SettingsRow
                  label="Unfinished trip"
                  value={formatDateTime(activeJourney.startedAt)}
                />
              ) : (
                <SettingsRow label="Unfinished trip" value="None" />
              )}
            </View>
            {activeJourney ? (
              <SettingsButton
                label="Discard unfinished trip"
                onPress={handleDiscardActiveJourney}
                variant="destructive"
              />
            ) : null}
          </SettingsSection>

          <SettingsSection title="Data">
            <SettingsButton
              label={isBackupBusy ? "Working..." : "Export backup"}
              onPress={handleExportBackup}
            />
            <SettingsButton
              label={isBackupBusy ? "Working..." : "Import backup"}
              onPress={handleImportBackup}
            />
            <SettingsButton
              label="Delete all journeys"
              onPress={handleClearAllData}
              variant="destructive"
            />
          </SettingsSection>

          <SettingsSection title="About">
            <View style={[styles.card, { backgroundColor: cardBackground }]}>
              <SettingsRow
                label="Version"
                value={Constants.expoConfig?.version ?? "1.0.0"}
              />
              <SettingsRow label="App" value="Driving Journal" />
            </View>
          </SettingsSection>
        </ScrollView>
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1, paddingHorizontal: 16 },
  title: { marginVertical: 12 },
  scroll: { paddingBottom: 24, gap: 20 },
  section: { gap: 8 },
  sectionTitle: { fontSize: 14, opacity: 0.7, marginLeft: 4 },
  sectionBody: { gap: 8 },
  card: { borderRadius: 20, overflow: "hidden" },
  row: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 14,
    paddingHorizontal: 16,
    gap: 12,
  },
  rowValue: { fontSize: 14, opacity: 0.7, flexShrink: 1, textAlign: "right" },
  rowPressed: { opacity: 0.7 },
  editableChip: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 6,
    paddingLeft: 10,
    paddingRight: 8,
    borderRadius: 12,
    flexShrink: 1,
  },
  editableChipText: {
    fontSize: 14,
    fontWeight: "600",
  },
  editableChevron: {
    fontSize: 18,
    lineHeight: 20,
    fontWeight: "600",
  },
  buttonBase: {
    borderRadius: 20,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
  },
  buttonLabel: {
    fontSize: 16,
    textAlign: "center",
  },
  buttonLabelPrimary: {
    color: "#fff",
  },
  buttonLabelDestructive: {
    color: "#dc2626",
  },
  themePickerContainer: {
    padding: 16,
    gap: 12,
  },
  themePickerTrack: {
    flexDirection: "row",
    borderRadius: 14,
    padding: 4,
    gap: 4,
  },
  themePickerOption: {
    flex: 1,
    paddingVertical: 10,
    borderRadius: 12,
    alignItems: "center",
  },
  themePickerOptionSelected: {
    backgroundColor: Colors.light.tint,
  },
  themePickerOptionPressed: {
    opacity: 0.7,
  },
  themePickerOptionText: {
    fontSize: 14,
    fontWeight: "600",
  },
  themePickerOptionTextSelected: {
    color: "#fff",
  },
  lyricsLeadContainer: {
    padding: 16,
    gap: 8,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: "rgba(128, 128, 128, 0.35)",
  },
  lyricsLeadHint: {
    fontSize: 13,
    opacity: 0.65,
    lineHeight: 18,
  },
  lyricsLeadRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 16,
    marginTop: 4,
  },
  lyricsLeadButton: {
    width: 44,
    height: 44,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  lyricsLeadButtonPressed: {
    opacity: 0.7,
  },
  lyricsLeadButtonDisabled: {
    opacity: 0.35,
  },
  lyricsLeadButtonText: {
    fontSize: 24,
    lineHeight: 28,
    fontWeight: "600",
  },
  lyricsLeadValue: {
    fontSize: 16,
    fontWeight: "600",
    minWidth: 120,
    textAlign: "center",
  },
  lyricsLeadStep: {
    fontSize: 12,
    opacity: 0.5,
    textAlign: "center",
  },
});
