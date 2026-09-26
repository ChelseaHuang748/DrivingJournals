import { useCallback, useEffect, useMemo, useRef } from "react";
import { LayoutChangeEvent, StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";

import { ThemedText } from "@/components/themed-text";
import { formatRouteRangeTime } from "@/lib/format";
import {
  MIN_RANGE_PERCENT,
  normalizeRouteRange,
  routeRecordedAtForPercent,
  type RouteRange,
} from "@/lib/route-schematic";

type RouteRangeSliderProps = {
  range: RouteRange;
  onChange: (range: RouteRange) => void;
  recordedAtTimes?: number[] | null;
};

const THUMB_SIZE = 28;
const TRACK_HEIGHT = 6;

function clampPercentWorklet(value: number): number {
  "worklet";
  return Math.max(0, Math.min(1, value));
}

export function RouteRangeSlider({
  range,
  onChange,
  recordedAtTimes,
}: RouteRangeSliderProps) {
  const draggingRef = useRef<"start" | "end" | null>(null);
  const startPercent = useSharedValue(range.startPercent);
  const endPercent = useSharedValue(range.endPercent);
  const trackWidth = useSharedValue(0);
  const dragOrigin = useSharedValue(0);

  const emitRange = useCallback(
    (start: number, end: number) => {
      onChange(normalizeRouteRange(start, end));
    },
    [onChange],
  );

  const markDragging = useCallback((thumb: "start" | "end") => {
    draggingRef.current = thumb;
  }, []);

  const clearDragging = useCallback(() => {
    draggingRef.current = null;
  }, []);

  useEffect(() => {
    if (draggingRef.current !== null) return;
    startPercent.value = range.startPercent;
    endPercent.value = range.endPercent;
  }, [endPercent, range.endPercent, range.startPercent, startPercent]);

  const onTrackLayout = useCallback(
    (event: LayoutChangeEvent) => {
      trackWidth.value = event.nativeEvent.layout.width;
    },
    [trackWidth],
  );

  const startGesture = useMemo(
    () =>
      Gesture.Pan()
        .onBegin(() => {
          dragOrigin.value = startPercent.value;
          runOnJS(markDragging)("start");
        })
        .onUpdate((event) => {
          if (trackWidth.value <= 0) return;

          const nextStart = clampPercentWorklet(
            dragOrigin.value + event.translationX / trackWidth.value,
          );
          const maxStart = endPercent.value - MIN_RANGE_PERCENT;
          startPercent.value = Math.min(nextStart, maxStart);
          runOnJS(emitRange)(startPercent.value, endPercent.value);
        })
        .onFinalize(() => {
          runOnJS(clearDragging)();
        }),
    [
      clearDragging,
      dragOrigin,
      emitRange,
      endPercent,
      markDragging,
      startPercent,
      trackWidth,
    ],
  );

  const endGesture = useMemo(
    () =>
      Gesture.Pan()
        .onBegin(() => {
          dragOrigin.value = endPercent.value;
          runOnJS(markDragging)("end");
        })
        .onUpdate((event) => {
          if (trackWidth.value <= 0) return;

          const nextEnd = clampPercentWorklet(
            dragOrigin.value + event.translationX / trackWidth.value,
          );
          const minEnd = startPercent.value + MIN_RANGE_PERCENT;
          endPercent.value = Math.max(nextEnd, minEnd);
          runOnJS(emitRange)(startPercent.value, endPercent.value);
        })
        .onFinalize(() => {
          runOnJS(clearDragging)();
        }),
    [
      clearDragging,
      dragOrigin,
      emitRange,
      endPercent,
      markDragging,
      startPercent,
      trackWidth,
    ],
  );

  const startThumbStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: trackWidth.value * startPercent.value - THUMB_SIZE / 2 },
    ],
  }));

  const endThumbStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: trackWidth.value * endPercent.value - THUMB_SIZE / 2 },
    ],
  }));

  const selectionStyle = useAnimatedStyle(() => ({
    left: trackWidth.value * startPercent.value,
    width: Math.max(
      trackWidth.value * (endPercent.value - startPercent.value),
      trackWidth.value * MIN_RANGE_PERCENT,
    ),
  }));

  const hasTimes = recordedAtTimes != null && recordedAtTimes.length > 0;
  const timeReference = hasTimes ? recordedAtTimes[0] : undefined;
  const startLabel = hasTimes
    ? formatRouteRangeTime(
        routeRecordedAtForPercent(recordedAtTimes, range.startPercent) ??
          recordedAtTimes[0],
        timeReference,
      )
    : `${Math.round(range.startPercent * 100)}%`;
  const endLabel = hasTimes
    ? formatRouteRangeTime(
        routeRecordedAtForPercent(recordedAtTimes, range.endPercent) ??
          recordedAtTimes.at(-1)!,
        timeReference,
      )
    : `${Math.round(range.endPercent * 100)}%`;

  return (
    <View style={styles.container}>
      <View style={styles.labels}>
        <ThemedText style={styles.label}>Start</ThemedText>
        <ThemedText style={styles.label}>End</ThemedText>
      </View>

      <View style={styles.trackWrap} onLayout={onTrackLayout}>
        <View style={styles.track} />
        <Animated.View style={[styles.selection, selectionStyle]} />

        <GestureDetector gesture={startGesture}>
          <Animated.View style={[styles.thumb, startThumbStyle]} />
        </GestureDetector>

        <GestureDetector gesture={endGesture}>
          <Animated.View style={[styles.thumb, endThumbStyle]} />
        </GestureDetector>
      </View>

      <View style={styles.valueRow}>
        <ThemedText style={styles.value}>{startLabel}</ThemedText>
        <ThemedText style={styles.value}>{endLabel}</ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  labels: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  label: {
    fontSize: 13,
    opacity: 0.7,
  },
  trackWrap: {
    height: THUMB_SIZE,
    justifyContent: "center",
  },
  track: {
    height: TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
    backgroundColor: "rgba(120, 120, 128, 0.2)",
  },
  selection: {
    position: "absolute",
    height: TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
    backgroundColor: "rgba(249, 115, 22, 0.35)",
    zIndex: 1,
  },
  thumb: {
    position: "absolute",
    top: 0,
    width: THUMB_SIZE,
    height: THUMB_SIZE,
    borderRadius: THUMB_SIZE / 2,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "rgba(0, 0, 0, 0.08)",
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 4,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
    zIndex: 2,
  },
  valueRow: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  value: {
    fontSize: 12,
    opacity: 0.65,
    fontVariant: ["tabular-nums"],
  },
});
