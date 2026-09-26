import { Platform, StyleSheet, View } from "react-native";
import { BlurView, type BlurTint } from "expo-blur";
import {
  GlassView,
  isGlassEffectAPIAvailable,
} from "expo-glass-effect";

import { useColorScheme } from "@/hooks/use-color-scheme";
import { useTabBarThemeStore } from "@/stores/tab-bar-theme-store";

/** 磨砂强度 1–100（BlurView 降级） */
export const TAB_BAR_BLUR_INTENSITY = 50;

/** 磨砂材质（BlurView 降级） */
export const TAB_BAR_BLUR_TINT: BlurTint = "systemUltraThinMaterial";

/** Tab 图标距上边缘的内边距 */
export const TAB_BAR_TOP_PADDING = 8;

/** 悬浮 tab 左右边距 */
export const TAB_BAR_HORIZONTAL_INSET = 16;

/** 悬浮 tab 距底部安全区额外间距 */
export const TAB_BAR_FLOATING_MARGIN = -6;

/** 胶囊圆角（半圆端） */
export const TAB_BAR_CORNER_RADIUS = 999;

/** 中性灰分隔线（Now Playing 播放控制区等复用） */
export const TAB_BAR_TOP_BORDER = "rgba(120, 120, 128, 0.45)";

const TAB_BAR_CORE_HEIGHT = Platform.select({
  ios: 56,
  android: 64,
  default: 56,
}) ?? 49;

export const TAB_BAR_HEIGHT = TAB_BAR_CORE_HEIGHT + TAB_BAR_TOP_PADDING;

const supportsNativeGlass =
  Platform.OS === "ios" && isGlassEffectAPIAvailable();

function TabBarBlurFallback({ tint }: { tint: BlurTint }) {
  return (
    <BlurView
      intensity={Platform.OS === "ios" ? TAB_BAR_BLUR_INTENSITY : 80}
      tint={tint}
      blurMethod={
        Platform.OS === "android" ? "dimezisBlurViewSdk31Plus" : undefined
      }
      style={StyleSheet.absoluteFill}
    />
  );
}

export function GlassTabBarBackground() {
  const colorScheme = useColorScheme() ?? "light";
  const isDark = colorScheme === "dark";
  const tabBarOverride = useTabBarThemeStore((state) => state.override);
  const solidBackground = tabBarOverride?.backgroundColor;

  if (solidBackground === "transparent") {
    return null;
  }

  if (solidBackground) {
    return (
      <View
        style={[StyleSheet.absoluteFill, { backgroundColor: solidBackground }]}
      />
    );
  }

  const blurTint = tabBarOverride?.blurTint ?? TAB_BAR_BLUR_TINT;

  if (supportsNativeGlass) {
    return (
      <GlassView
        style={StyleSheet.absoluteFill}
        glassEffectStyle="regular"
        colorScheme={isDark ? "dark" : "light"}
      />
    );
  }

  return <TabBarBlurFallback tint={blurTint} />;
}

export const tabBarFloatingStyle = {
  marginHorizontal: TAB_BAR_HORIZONTAL_INSET,
  borderRadius: TAB_BAR_CORNER_RADIUS,
  overflow: "hidden" as const,
  height: TAB_BAR_HEIGHT,
  shadowColor: "#000",
  shadowOffset: { width: 0, height: 4 },
  shadowOpacity: 0.14,
  shadowRadius: 12,
  elevation: 10,
};
