import {
  type ReactNode,
  useCallback,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Platform, StyleSheet, View } from "react-native";
import { BlurView } from "expo-blur";
import {
  GlassView,
  isGlassEffectAPIAvailable,
} from "expo-glass-effect";
import { Gesture, GestureDetector } from "react-native-gesture-handler";
import Animated, {
  runOnJS,
  scrollTo,
  useAnimatedProps,
  useAnimatedReaction,
  useAnimatedRef,
  useAnimatedScrollHandler,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
} from "react-native-reanimated";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { useColorScheme } from "@/hooks/use-color-scheme";
import { getJourneyPanelExpandedTop } from "@/components/glass-back-button";

const HANDLE_BAR_ZONE = 58;
export const JOURNEY_PANEL_HANDLE_BAR_ZONE = HANDLE_BAR_ZONE;
const EXPANDED_TOLERANCE = 10;
const SCROLL_OVERFLOW_THRESHOLD = 2;
const SPRING_CONFIG = { damping: 24, stiffness: 220, mass: 0.8 };

const AnimatedBlurView = Animated.createAnimatedComponent(BlurView);

const supportsNativeGlass =
  Platform.OS === "ios" && isGlassEffectAPIAvailable();

function findNearestSnap(current: number, velocity: number, snaps: number[]) {
  "worklet";

  if (velocity > 600) {
    for (const snap of snaps) {
      if (snap > current + 8) return snap;
    }
    return snaps[snaps.length - 1];
  }

  if (velocity < -600) {
    for (let i = snaps.length - 1; i >= 0; i -= 1) {
      if (snaps[i] < current - 8) return snaps[i];
    }
    return snaps[0];
  }

  let nearest = snaps[0];
  let minDistance = Math.abs(current - snaps[0]);

  for (const snap of snaps) {
    const distance = Math.abs(current - snap);
    if (distance < minDistance) {
      minDistance = distance;
      nearest = snap;
    }
  }

  return nearest;
}

export type JourneyPanelSnap = "collapsed" | "middle" | "expanded";

function resolveSnapFromTarget(
  target: number,
  expanded: number,
  middle: number,
  collapsed: number,
): JourneyPanelSnap {
  "worklet";

  if (Math.abs(target - expanded) <= EXPANDED_TOLERANCE) {
    return "expanded";
  }
  if (Math.abs(target - collapsed) <= EXPANDED_TOLERANCE) {
    return "collapsed";
  }
  if (Math.abs(target - middle) <= EXPANDED_TOLERANCE) {
    return "middle";
  }

  const distances = [
    { snap: "expanded" as const, distance: Math.abs(target - expanded) },
    { snap: "middle" as const, distance: Math.abs(target - middle) },
    { snap: "collapsed" as const, distance: Math.abs(target - collapsed) },
  ];

  distances.sort((a, b) => a.distance - b.distance);
  return distances[0].snap;
}

export function getJourneyPanelSnapPoints(
  containerHeight: number,
  topInset: number,
  bottomInset: number,
) {
  const collapsed = containerHeight - HANDLE_BAR_ZONE - bottomInset;
  const middle = containerHeight * 0.52;
  const expanded = getJourneyPanelExpandedTop(topInset);

  return { collapsed, middle, expanded };
}

const MAP_EDGE_HORIZONTAL = 48;
const MAP_EDGE_EXTRA = 16;

export function getJourneyPanelMapEdgePadding(
  containerHeight: number,
  topInset: number,
  bottomInset: number,
  snap: keyof ReturnType<typeof getJourneyPanelSnapPoints> = "middle",
) {
  const snapPoints = getJourneyPanelSnapPoints(
    containerHeight,
    topInset,
    bottomInset,
  );
  const panelHeight = containerHeight - snapPoints[snap];

  return {
    top: getJourneyPanelExpandedTop(topInset) + topInset + MAP_EDGE_EXTRA,
    right: MAP_EDGE_HORIZONTAL,
    bottom: panelHeight + MAP_EDGE_EXTRA,
    left: MAP_EDGE_HORIZONTAL,
  };
}

type Props = {
  children: ReactNode;
  containerHeight: number;
  initialSnap?: JourneyPanelSnap;
  onSnapChange?: (snap: JourneyPanelSnap) => void;
  /** When set, dragging to collapsed dismisses the sheet */
  onDismiss?: () => void;
};

export function JourneyDetailPanel({
  children,
  containerHeight,
  initialSnap = "middle",
  onSnapChange,
  onDismiss,
}: Props) {
  const colorScheme = useColorScheme() ?? "light";
  const insets = useSafeAreaInsets();
  const isDark = colorScheme === "dark";
  const bottomInset = Math.max(insets.bottom, 26);
  const scrollRef = useAnimatedRef<Animated.ScrollView>();

  const [isExpanded, setIsExpanded] = useState(initialSnap === "expanded");
  const [contentHeight, setContentHeight] = useState(0);
  const [viewportHeight, setViewportHeight] = useState(0);

  const hasOverflow =
    contentHeight > viewportHeight + SCROLL_OVERFLOW_THRESHOLD;
  const canScroll = isExpanded && hasOverflow;

  const snapPoints = useMemo(
    () => getJourneyPanelSnapPoints(containerHeight, insets.top, bottomInset),
    [containerHeight, bottomInset, insets.top],
  );

  const snapValues = useMemo(
    () => [snapPoints.expanded, snapPoints.middle, snapPoints.collapsed],
    [snapPoints],
  );

  const initialTop = snapPoints[initialSnap];

  const sheetTop = useSharedValue(initialTop);
  const dragStartTop = useSharedValue(initialTop);
  const scrollY = useSharedValue(0);
  const hasOverflowShared = useSharedValue(false);
  const snapExpanded = useSharedValue(snapPoints.expanded);
  const snapMiddle = useSharedValue(snapPoints.middle);
  const snapCollapsed = useSharedValue(snapPoints.collapsed);
  const dismissEnabled = useSharedValue(onDismiss != null);
  const dismissTop = useSharedValue(containerHeight + 60);

  const resetScroll = useCallback(() => {
    scrollTo(scrollRef, 0, 0, false);
    scrollY.value = 0;
  }, [scrollRef, scrollY]);

  const notifySnapChange = useCallback(
    (snap: JourneyPanelSnap) => {
      onSnapChange?.(snap);
    },
    [onSnapChange],
  );

  const notifyDismiss = useCallback(() => {
    onDismiss?.();
  }, [onDismiss]);

  useEffect(() => {
    dismissEnabled.value = onDismiss != null;
  }, [onDismiss, dismissEnabled]);

  useEffect(() => {
    dismissTop.value = containerHeight + 60;
  }, [containerHeight, dismissTop]);

  useEffect(() => {
    snapExpanded.value = snapPoints.expanded;
    snapMiddle.value = snapPoints.middle;
    snapCollapsed.value = snapPoints.collapsed;
  }, [
    snapPoints.expanded,
    snapPoints.middle,
    snapPoints.collapsed,
    snapExpanded,
    snapMiddle,
    snapCollapsed,
  ]);

  useEffect(() => {
    hasOverflowShared.value = hasOverflow;
  }, [hasOverflow, hasOverflowShared]);

  useEffect(() => {
    const top = snapPoints[initialSnap];
    sheetTop.value = top;
    dragStartTop.value = top;
    setIsExpanded(initialSnap === "expanded");
    resetScroll();
  }, [
    initialSnap,
    snapPoints.expanded,
    snapPoints.middle,
    snapPoints.collapsed,
    sheetTop,
    dragStartTop,
    resetScroll,
  ]);

  useAnimatedReaction(
    () => sheetTop.value,
    (current, previous) => {
      const expanded =
        Math.abs(current - snapExpanded.value) <= EXPANDED_TOLERANCE;

      runOnJS(setIsExpanded)(expanded);

      if (
        previous != null &&
        Math.abs(previous - snapExpanded.value) <= EXPANDED_TOLERANCE &&
        !expanded
      ) {
        runOnJS(resetScroll)();
      }
    },
    [resetScroll],
  );

  const scrollHandler = useAnimatedScrollHandler({
    onScroll: (event) => {
      scrollY.value = event.contentOffset.y;
    },
  });

  const scrollGesture = Gesture.Native();

  const panGesture = Gesture.Pan()
    .activeOffsetY([-8, 8])
    .simultaneousWithExternalGesture(scrollGesture)
    .onBegin(() => {
      dragStartTop.value = sheetTop.value;
    })
    .onUpdate((event) => {
      if (scrollY.value > 0) {
        return;
      }

      const atExpanded =
        sheetTop.value <= snapExpanded.value + EXPANDED_TOLERANCE;

      if (atExpanded && hasOverflowShared.value && event.translationY < 0) {
        return;
      }

      const nextTop = dragStartTop.value + event.translationY;
      const maxTop = dismissEnabled.value
        ? dismissTop.value
        : snapCollapsed.value;
      sheetTop.value = Math.min(maxTop, Math.max(snapExpanded.value, nextTop));
    })
    .onEnd((event) => {
      const canDismiss = dismissEnabled.value;
      const pastDismissThreshold =
        canDismiss && sheetTop.value > snapCollapsed.value + 48;
      const fastDismiss =
        canDismiss &&
        event.velocityY > 700 &&
        sheetTop.value >= snapCollapsed.value - 24;

      if (pastDismissThreshold || fastDismiss) {
        sheetTop.value = withSpring(dismissTop.value, SPRING_CONFIG, (finished) => {
          if (finished) {
            runOnJS(notifyDismiss)();
          }
        });
        return;
      }

      const target = findNearestSnap(
        sheetTop.value,
        event.velocityY,
        snapValues,
      );

      if (
        canDismiss &&
        Math.abs(target - snapCollapsed.value) <= EXPANDED_TOLERANCE
      ) {
        sheetTop.value = withSpring(dismissTop.value, SPRING_CONFIG, (finished) => {
          if (finished) {
            runOnJS(notifyDismiss)();
          }
        });
        return;
      }

      sheetTop.value = withSpring(target, SPRING_CONFIG);

      if (onSnapChange) {
        const snap = resolveSnapFromTarget(
          target,
          snapExpanded.value,
          snapMiddle.value,
          snapCollapsed.value,
        );
        runOnJS(notifySnapChange)(snap);
      }
    });

  const sheetAnimatedStyle = useAnimatedStyle(() => ({
    top: sheetTop.value,
  }));

  const blurIntensityCap = Platform.OS === "ios" ? 100 : 80;

  const blurAnimatedProps = useAnimatedProps(() => ({
    intensity: blurIntensityCap,
  }));

  const overlayAnimatedStyle = useAnimatedStyle(() => ({
    opacity: 1,
  }));

  const blurTint =
    Platform.OS === "ios"
      ? isDark
        ? "systemChromeMaterialDark"
        : "systemChromeMaterialLight"
      : isDark
        ? "dark"
        : "light";

  const handleColor = isDark ? "#8e8e93" : "#aeaeb2";
  const glassEdgeColor = isDark
    ? "rgba(255, 255, 255, 0.14)"
    : "rgba(255, 255, 255, 0.72)";

  return (
    <Animated.View
      style={[
        styles.sheet,
        { borderTopColor: glassEdgeColor },
        sheetAnimatedStyle,
      ]}
    >
      {supportsNativeGlass ? (
        <GlassView
          style={StyleSheet.absoluteFill}
          glassEffectStyle="regular"
          colorScheme={isDark ? "dark" : "light"}
          isInteractive
        />
      ) : (
        <>
          <AnimatedBlurView
            animatedProps={blurAnimatedProps}
            tint={blurTint}
            blurMethod={
              Platform.OS === "android" ? "dimezisBlurViewSdk31Plus" : undefined
            }
            style={StyleSheet.absoluteFill}
          />
          <Animated.View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              styles.blurOverlay,
              isDark ? styles.blurOverlayDark : styles.blurOverlayLight,
              overlayAnimatedStyle,
            ]}
          />
        </>
      )}

      <GestureDetector gesture={panGesture}>
        <Animated.View style={styles.panelBody}>
          <View style={styles.handleArea}>
            <View style={[styles.handle, { backgroundColor: handleColor }]} />
          </View>

          <GestureDetector gesture={scrollGesture}>
            <Animated.ScrollView
              ref={scrollRef}
              style={styles.scrollView}
              showsVerticalScrollIndicator={false}
              scrollEnabled={canScroll}
              bounces={canScroll}
              onScroll={scrollHandler}
              scrollEventThrottle={16}
              onLayout={(event) => {
                setViewportHeight(event.nativeEvent.layout.height);
              }}
              onContentSizeChange={(_width, height) => {
                setContentHeight(height);
              }}
              contentContainerStyle={[
                styles.content,
                { paddingBottom: bottomInset },
              ]}
            >
              {children}
            </Animated.ScrollView>
          </GestureDetector>
        </Animated.View>
      </GestureDetector>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  sheet: {
    position: "absolute",
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 5,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderTopWidth: StyleSheet.hairlineWidth,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 12,
  },
  blurOverlay: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
  },
  blurOverlayLight: {
    backgroundColor: "rgba(255, 255, 255, 0.18)",
  },
  blurOverlayDark: {
    backgroundColor: "rgba(0, 0, 0, 0.22)",
  },
  panelBody: {
    flex: 1,
  },
  handleArea: {
    paddingTop: 8,
    paddingBottom: 14,
    justifyContent: "flex-start",
    alignItems: "center",
  },
  handle: {
    width: 44,
    height: 6,
    borderRadius: 3,
    alignSelf: "center",
  },
  scrollView: {
    flex: 1,
  },
  content: {
    paddingHorizontal: 16,
    gap: 6,
  },
});
