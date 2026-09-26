import { useCallback, useEffect, useMemo, useRef } from "react";
import { LayoutChangeEvent, StyleSheet, View } from "react-native";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  useAnimatedStyle,
  useSharedValue,
} from "react-native-reanimated";

import { ThemedText } from "@/components/themed-text";
import {
  ROUTE_STROKE_MAX,
  ROUTE_STROKE_MIN,
  strokeWidthToPercent,
} from "@/lib/route-schematic";

type RouteStrokeWidthSliderProps = {
  value: number;
  onChange: (strokeWidth: number) => void;
};

const THUMB_SIZE = 28;
const TRACK_HEIGHT = 6;
const STROKE_RANGE = ROUTE_STROKE_MAX - ROUTE_STROKE_MIN;

function widthFromPercentWorklet(percent: number): number {
  "worklet";
  const raw = ROUTE_STROKE_MIN + percent * STROKE_RANGE;
  return Math.min(
    ROUTE_STROKE_MAX,
    Math.max(ROUTE_STROKE_MIN, Math.round(raw)),
  );
}

export function RouteStrokeWidthSlider({
  value,
  onChange,
}: RouteStrokeWidthSliderProps) {
  const draggingRef = useRef(false);
  const lastEmittedRef = useRef(value);
  const percent = useSharedValue(strokeWidthToPercent(value));
  const trackWidth = useSharedValue(0);
  const dragOrigin = useSharedValue(0);

  const emitValue = useCallback(
    (next: number) => {
      if (lastEmittedRef.current === next) return;
      lastEmittedRef.current = next;
      onChange(next);
    },
    [onChange],
  );

  const markDragging = useCallback((dragging: boolean) => {
    draggingRef.current = dragging;
  }, []);

  useEffect(() => {
    if (draggingRef.current) return;
    lastEmittedRef.current = value;
    percent.value = strokeWidthToPercent(value);
  }, [percent, value]);

  const onTrackLayout = useCallback(
    (event: LayoutChangeEvent) => {
      trackWidth.value = event.nativeEvent.layout.width;
    },
    [trackWidth],
  );

  const panGesture = useMemo(
    () =>
      Gesture.Pan()
        .onBegin(() => {
          dragOrigin.value = percent.value;
          runOnJS(markDragging)(true);
        })
        .onUpdate((event) => {
          if (trackWidth.value <= 0) return;

          const nextPercent = Math.max(
            0,
            Math.min(1, dragOrigin.value + event.translationX / trackWidth.value),
          );
          percent.value = nextPercent;
          runOnJS(emitValue)(widthFromPercentWorklet(nextPercent));
        })
        .onFinalize(() => {
          runOnJS(markDragging)(false);
          runOnJS(emitValue)(widthFromPercentWorklet(percent.value));
        }),
    [dragOrigin, emitValue, markDragging, percent, trackWidth],
  );

  const fillStyle = useAnimatedStyle(() => ({
    width: trackWidth.value * percent.value,
  }));

  const thumbStyle = useAnimatedStyle(() => ({
    transform: [
      { translateX: trackWidth.value * percent.value - THUMB_SIZE / 2 },
    ],
  }));

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <ThemedText style={styles.label}>Line width</ThemedText>
        <ThemedText style={styles.value}>{Math.round(value)} px</ThemedText>
      </View>

      <View style={styles.trackWrap} onLayout={onTrackLayout}>
        <View style={styles.track} />
        <Animated.View style={[styles.fill, fillStyle]} />
        <GestureDetector gesture={panGesture}>
          <Animated.View style={[styles.thumb, thumbStyle]} />
        </GestureDetector>
      </View>

      <View style={styles.bounds}>
        <ThemedText style={styles.bound}>{ROUTE_STROKE_MIN} px</ThemedText>
        <ThemedText style={styles.bound}>{ROUTE_STROKE_MAX} px</ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  label: {
    fontSize: 14,
    fontWeight: "600",
  },
  value: {
    fontSize: 14,
    opacity: 0.75,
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
  fill: {
    position: "absolute",
    left: 0,
    height: TRACK_HEIGHT,
    borderRadius: TRACK_HEIGHT / 2,
    backgroundColor: "rgba(249, 115, 22, 0.45)",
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
  },
  bounds: {
    flexDirection: "row",
    justifyContent: "space-between",
  },
  bound: {
    fontSize: 12,
    opacity: 0.65,
  },
});
