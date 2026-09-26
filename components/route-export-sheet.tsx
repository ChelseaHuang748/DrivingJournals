import { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";

import { GlassActionButton } from "@/components/glass-action-button";
import { RouteRangeSlider } from "@/components/route-range-slider";
import { RouteStrokeWidthSlider } from "@/components/route-stroke-width-slider";
import { RouteSchematicSvg } from "@/components/route-schematic-svg";
import { ThemedText } from "@/components/themed-text";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { formatDistance } from "@/lib/format";
import { exportRoutePngToFile, shareRoutePngFile } from "@/lib/route-export";
import {
  loadRouteExportPreferences,
  saveRouteExportPreferences,
  type RouteExportPreferences,
} from "@/lib/route-export-preferences";
import {
  applyRouteExportTheme,
  buildRoutePaths,
  calcRouteDistanceForRange,
  calcRouteDistanceM,
  casingWidthForStroke,
  DEFAULT_ROUTE_EXPORT_STYLE,
  findRouteExportTheme,
  isLightRouteColor,
  ROUTE_COLOR_OPTIONS,
  ROUTE_EXPORT_SIZE_OPTIONS,
  ROUTE_EXPORT_THEMES,
  SCHEMATIC_SIZE,
  type LatLng,
  type RouteExportSize,
  type RouteExportStyle,
  type RouteExportTheme,
  type RouteRange,
} from "@/lib/route-schematic";
import { showAppErrorToast, showAppSuccessToast } from "@/lib/toast";

type RouteExportPoint = LatLng & {
  recordedAt?: number;
};

type RouteExportSheetProps = {
  visible: boolean;
  onClose: () => void;
  points: RouteExportPoint[];
  journeyId: number;
};

const PREVIEW_CANVAS_BACKGROUND = "#D1D1D6";
const PREVIEW_HEIGHT = 180;
const SHEET_CORNER_RADIUS = 20;

const DEFAULT_RANGE: RouteRange = {
  startPercent: 0,
  endPercent: 1,
};

export function RouteExportSheet({
  visible,
  onClose,
  points,
  journeyId,
}: RouteExportSheetProps) {
  const colorScheme = useColorScheme();
  const isDark = colorScheme === "dark";
  const tint = Colors[colorScheme ?? "light"].tint;
  const pageBackground = isDark ? "#000000" : "#F2F2F7";
  const cardBackground = isDark ? "#1C1C1E" : "#FFFFFF";
  const [range, setRange] = useState<RouteRange>(DEFAULT_RANGE);
  const [exportStyle, setExportStyle] = useState<RouteExportStyle>(
    DEFAULT_ROUTE_EXPORT_STYLE,
  );
  const [exportSize, setExportSize] = useState<RouteExportSize>(2048);
  const [exporting, setExporting] = useState(false);
  const [preferencesLoaded, setPreferencesLoaded] = useState(false);
  const skipNextSaveRef = useRef(false);

  const canExport = points.length >= 2 && Platform.OS !== "web";

  const recordedAtTimes = useMemo(() => {
    if (points.every((point) => typeof point.recordedAt === "number")) {
      return points.map((point) => point.recordedAt as number);
    }
    return null;
  }, [points]);

  const activeThemeId = useMemo(
    () =>
      findRouteExportTheme(exportStyle.strokeColor, exportStyle.casingColor)
        ?.id ?? null,
    [exportStyle.casingColor, exportStyle.strokeColor],
  );

  useEffect(() => {
    if (!visible) {
      setPreferencesLoaded(false);
      skipNextSaveRef.current = false;
      return;
    }

    let cancelled = false;
    void loadRouteExportPreferences().then((preferences) => {
      if (cancelled) return;
      skipNextSaveRef.current = true;
      setExportStyle(preferences.style);
      setExportSize(preferences.exportSize);
      setPreferencesLoaded(true);
    });

    return () => {
      cancelled = true;
    };
  }, [visible]);

  useEffect(() => {
    if (!visible || !preferencesLoaded) return;

    if (skipNextSaveRef.current) {
      skipNextSaveRef.current = false;
      return;
    }

    const preferences: RouteExportPreferences = {
      style: exportStyle,
      exportSize,
    };
    void saveRouteExportPreferences(preferences);
  }, [exportSize, exportStyle, preferencesLoaded, visible]);

  const previewPaths = useMemo(
    () =>
      buildRoutePaths(points, range, {
        includeContext: true,
        width: SCHEMATIC_SIZE,
        height: SCHEMATIC_SIZE,
      }),
    [points, range],
  );

  const exportPaths = useMemo(
    () =>
      buildRoutePaths(points, range, {
        includeContext: false,
        width: exportSize,
        height: exportSize,
        snapToHalfPixel: true,
        maxPoints: 1200,
      }),
    [exportSize, points, range],
  );

  const selectedDistanceM = useMemo(
    () => calcRouteDistanceForRange(points, range),
    [points, range],
  );

  const totalDistanceM = useMemo(() => calcRouteDistanceM(points), [points]);

  function updateStrokeColor(strokeColor: string) {
    setExportStyle((current) => ({ ...current, strokeColor }));
  }

  function updateCasingColor(casingColor: string) {
    setExportStyle((current) => ({ ...current, casingColor }));
  }

  function updateStrokeWidth(strokeWidth: number) {
    setExportStyle((current) => {
      if (current.strokeWidth === strokeWidth) return current;
      return {
        ...current,
        strokeWidth,
        casingWidth: casingWidthForStroke(strokeWidth),
      };
    });
  }

  function updateStartMarkerColor(startMarkerColor: string) {
    setExportStyle((current) => ({ ...current, startMarkerColor }));
  }

  function updateEndMarkerColor(endMarkerColor: string) {
    setExportStyle((current) => ({ ...current, endMarkerColor }));
  }

  function toggleOutline() {
    setExportStyle((current) => ({
      ...current,
      showOutline: !current.showOutline,
    }));
  }

  function toggleMarkers() {
    setExportStyle((current) => ({
      ...current,
      showMarkers: !current.showMarkers,
    }));
  }

  function applyTheme(theme: RouteExportTheme) {
    setExportStyle((current) => applyRouteExportTheme(current, theme));
  }

  function resetSheetState() {
    setRange(DEFAULT_RANGE);
  }

  async function handleExportPng() {
    if (!canExport || exporting) return;

    setExporting(true);
    try {
      const path = await exportRoutePngToFile(
        journeyId,
        exportPaths.selectedPathD,
        exportStyle,
        {
          width: exportSize,
          height: exportSize,
          startPoint: exportPaths.startPoint,
          endPoint: exportPaths.endPoint,
        },
      );

      onClose();
      setTimeout(() => {
        void (async () => {
          try {
            await shareRoutePngFile(path);
            showAppSuccessToast("PNG exported.");
          } catch (error) {
            showAppErrorToast(
              error instanceof Error ? error.message : "Failed to share PNG.",
            );
          }
        })();
      }, 600);
    } catch (error) {
      showAppErrorToast(
        error instanceof Error ? error.message : "Failed to export PNG.",
      );
    } finally {
      setExporting(false);
    }
  }

  function handleClose() {
    if (exporting) return;
    resetSheetState();
    onClose();
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={handleClose}
      onDismiss={resetSheetState}
    >
      <View style={styles.modalRoot}>
        <Pressable
          style={styles.backdrop}
          onPress={handleClose}
          disabled={exporting}
          accessibilityLabel="Close"
        />
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: pageBackground,
              borderColor: isDark
                ? "rgba(255, 255, 255, 0.12)"
                : "rgba(0, 0, 0, 0.08)",
            },
          ]}
        >
          <SafeAreaView edges={["bottom"]} style={styles.safeArea}>
        <View style={styles.fixedTop}>
          <View style={styles.header}>
            <ThemedText type="subtitle">Export route</ThemedText>
            <Pressable
              onPress={handleClose}
              disabled={exporting}
              style={styles.closeButton}
              accessibilityLabel="Close"
            >
              <Ionicons
                name="close"
                size={22}
                color={isDark ? "#ECEDEE" : "#11181C"}
              />
            </Pressable>
          </View>

          <ThemedText style={styles.subtitle}>
            Exports a transparent PNG and opens the share sheet.
          </ThemedText>

          <View style={[styles.previewCard, { backgroundColor: cardBackground }]}>
            <View style={styles.previewFrame}>
              {canExport ? (
                <RouteSchematicSvg
                  selectedPathD={previewPaths.selectedPathD}
                  contextPathD={previewPaths.contextPathD}
                  startPoint={previewPaths.startPoint}
                  endPoint={previewPaths.endPoint}
                  canvasWidth={SCHEMATIC_SIZE}
                  canvasHeight={SCHEMATIC_SIZE}
                  style={exportStyle}
                />
              ) : (
                <View style={styles.previewFallback}>
                  <ThemedText style={styles.previewFallbackText}>
                    {Platform.OS === "web"
                      ? "Route export is not supported on web."
                      : "Not enough route points to export."}
                  </ThemedText>
                </View>
              )}
            </View>
          </View>
        </View>

        <ScrollView
          style={styles.controlsScroll}
          contentContainerStyle={styles.controlsContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {canExport ? (
            <>
              <RouteRangeSlider
                range={range}
                onChange={setRange}
                recordedAtTimes={recordedAtTimes}
              />

              <ThemedText style={styles.distanceText}>
                Selected {formatDistance(selectedDistanceM)}
                {totalDistanceM > 0
                  ? ` of ${formatDistance(totalDistanceM)}`
                  : ""}
              </ThemedText>

              <View style={[styles.styleCard, { backgroundColor: cardBackground }]}>
                <View style={styles.themeSection}>
                  <ThemedText style={styles.styleTitle}>Themes</ThemedText>
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    nestedScrollEnabled
                    contentContainerStyle={styles.themeRow}
                  >
                    {ROUTE_EXPORT_THEMES.map((theme) => (
                      <ThemeRing
                        key={theme.id}
                        theme={theme}
                        selected={activeThemeId === theme.id}
                        tint={tint}
                        onPress={() => applyTheme(theme)}
                      />
                    ))}
                  </ScrollView>
                </View>

                <ColorSwatchPicker
                  title="Line color"
                  value={exportStyle.strokeColor}
                  tint={tint}
                  onSelect={updateStrokeColor}
                />

                <ColorSwatchPicker
                  title="Outline color"
                  value={exportStyle.casingColor}
                  tint={tint}
                  onSelect={updateCasingColor}
                />

                <RouteStrokeWidthSlider
                  value={exportStyle.strokeWidth}
                  onChange={updateStrokeWidth}
                />

                <OptionChipRow
                  title="Export size"
                  options={ROUTE_EXPORT_SIZE_OPTIONS}
                  value={exportSize}
                  tint={tint}
                  onSelect={setExportSize}
                />

                <Pressable onPress={toggleOutline} style={styles.markerToggle}>
                  <Ionicons
                    name={exportStyle.showOutline ? "checkbox" : "square-outline"}
                    size={20}
                    color={tint}
                  />
                  <ThemedText style={styles.markerToggleText}>
                    Show outline
                  </ThemedText>
                </Pressable>

                <Pressable onPress={toggleMarkers} style={styles.markerToggle}>
                  <Ionicons
                    name={exportStyle.showMarkers ? "checkbox" : "square-outline"}
                    size={20}
                    color={tint}
                  />
                  <ThemedText style={styles.markerToggleText}>
                    Show start/end markers
                  </ThemedText>
                </Pressable>

                {exportStyle.showMarkers ? (
                  <>
                    <ColorSwatchPicker
                      title="Start marker"
                      value={exportStyle.startMarkerColor}
                      tint={tint}
                      onSelect={updateStartMarkerColor}
                    />
                    <ColorSwatchPicker
                      title="End marker"
                      value={exportStyle.endMarkerColor}
                      tint={tint}
                      onSelect={updateEndMarkerColor}
                    />
                  </>
                ) : null}
              </View>
            </>
          ) : null}
        </ScrollView>

        <View style={styles.footer}>
          {exporting ? (
            <View style={styles.exportingRow}>
              <ActivityIndicator color={tint} />
              <ThemedText style={styles.exportingText}>Creating PNG...</ThemedText>
            </View>
          ) : (
            <GlassActionButton
              label="Export PNG"
              onPress={handleExportPng}
              disabled={!canExport}
              compact
            />
          )}
        </View>
          </SafeAreaView>
        </View>
      </View>
    </Modal>
  );
}

type ColorSwatchPickerProps = {
  title: string;
  value: string;
  tint: string;
  onSelect: (color: string) => void;
};

type ThemeRingProps = {
  theme: RouteExportTheme;
  selected: boolean;
  tint: string;
  onPress: () => void;
};

function ThemeRing({ theme, selected, tint, onPress }: ThemeRingProps) {
  const casingNeedsBorder = isLightRouteColor(theme.casingColor);

  return (
    <Pressable
      onPress={onPress}
      style={[
        styles.themeRingButton,
        selected && { borderColor: tint },
      ]}
      accessibilityLabel={theme.label}
    >
      <View
        style={[
          styles.themeRing,
          { backgroundColor: theme.casingColor },
          casingNeedsBorder && styles.themeRingCasingBorder,
        ]}
      >
        <View
          style={[
            styles.themeRingInner,
            { backgroundColor: theme.strokeColor },
            isLightRouteColor(theme.strokeColor) && styles.themeRingInnerLight,
          ]}
        />
      </View>
    </Pressable>
  );
}

function OptionChipRow<T extends string | number>({
  title,
  options,
  value,
  tint,
  onSelect,
}: {
  title: string;
  options: readonly { label: string; value: T }[];
  value: T;
  tint: string;
  onSelect: (value: T) => void;
}) {
  return (
    <View style={styles.optionSection}>
      <ThemedText style={styles.styleTitle}>{title}</ThemedText>
      <View style={styles.optionRow}>
        {options.map((option) => {
          const selected = value === option.value;
          return (
            <Pressable
              key={option.label}
              onPress={() => onSelect(option.value)}
              style={[
                styles.optionChip,
                selected && {
                  backgroundColor: `${tint}22`,
                  borderColor: tint,
                },
              ]}
            >
              <ThemedText
                style={[
                  styles.optionChipText,
                  selected && { color: tint, fontWeight: "600" },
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

function ColorSwatchPicker({
  title,
  value,
  tint,
  onSelect,
}: ColorSwatchPickerProps) {
  return (
    <View style={styles.colorPicker}>
      <ThemedText style={styles.styleTitle}>{title}</ThemedText>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        nestedScrollEnabled
        contentContainerStyle={styles.colorRow}
      >
        {ROUTE_COLOR_OPTIONS.map((option) => {
          const selected = value === option.value;
          return (
            <Pressable
              key={`${title}-${option.value}`}
              onPress={() => onSelect(option.value)}
              style={[
                styles.colorSwatch,
                { backgroundColor: option.value },
                selected && [styles.colorSwatchSelected, { borderColor: tint }],
                isLightRouteColor(option.value) && styles.colorSwatchLight,
              ]}
              accessibilityLabel={option.label}
            />
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  modalRoot: {
    flex: 1,
    justifyContent: "flex-end",
  },
  backdrop: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "rgba(0, 0, 0, 0.28)",
  },
  sheet: {
    flex: 1,
    marginTop: 56,
    borderTopLeftRadius: SHEET_CORNER_RADIUS,
    borderTopRightRadius: SHEET_CORNER_RADIUS,
    borderTopWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
  },
  safeArea: {
    flex: 1,
  },
  fixedTop: {
    paddingHorizontal: 20,
    paddingTop: 8,
    gap: 6,
  },
  controlsScroll: {
    flex: 1,
  },
  controlsContent: {
    paddingHorizontal: 20,
    paddingTop: 8,
    paddingBottom: 8,
    gap: 16,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  closeButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  subtitle: {
    fontSize: 13,
    opacity: 0.72,
    lineHeight: 18,
    marginTop: -2,
  },
  previewCard: {
    borderRadius: 12,
    padding: 8,
  },
  previewFrame: {
    width: "100%",
    height: PREVIEW_HEIGHT,
    borderRadius: 10,
    overflow: "hidden",
    backgroundColor: PREVIEW_CANVAS_BACKGROUND,
  },
  previewFallback: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  previewFallbackText: {
    textAlign: "center",
    opacity: 0.7,
  },
  distanceText: {
    fontSize: 14,
    opacity: 0.75,
    textAlign: "center",
  },
  styleCard: {
    borderRadius: 12,
    padding: 16,
    gap: 12,
  },
  styleTitle: {
    fontSize: 14,
    fontWeight: "600",
  },
  themeSection: {
    gap: 10,
  },
  themeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingVertical: 2,
  },
  themeRingButton: {
    padding: 2,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: "transparent",
  },
  themeRing: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
  },
  themeRingCasingBorder: {
    borderWidth: 1,
    borderColor: "rgba(120, 120, 128, 0.35)",
  },
  themeRingInner: {
    width: 18,
    height: 18,
    borderRadius: 9,
  },
  themeRingInnerLight: {
    borderWidth: 1,
    borderColor: "rgba(0, 0, 0, 0.1)",
  },
  colorPicker: {
    gap: 10,
  },
  colorRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 2,
  },
  colorSwatch: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  colorSwatchSelected: {
    borderWidth: 2,
  },
  colorSwatchLight: {
    borderWidth: 1,
    borderColor: "rgba(0, 0, 0, 0.12)",
  },
  optionSection: {
    gap: 8,
  },
  optionRow: {
    flexDirection: "row",
    gap: 6,
  },
  optionChip: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 8,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "rgba(120, 120, 128, 0.25)",
  },
  optionChipText: {
    fontSize: 12,
  },
  markerToggle: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingTop: 4,
  },
  markerToggleText: {
    fontSize: 14,
  },
  footer: {
    paddingHorizontal: 20,
    paddingTop: 4,
    paddingBottom: 8,
  },
  exportingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    minHeight: 44,
  },
  exportingText: {
    opacity: 0.75,
  },
});
