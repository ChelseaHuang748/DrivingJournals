import { Pressable, Platform, StyleSheet, View } from "react-native";
import { BlurView, type BlurTint } from "expo-blur";
import {
  GlassView,
  isGlassEffectAPIAvailable,
} from "expo-glass-effect";

import { ThemedText } from "@/components/themed-text";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";

const BLUR_INTENSITY = 50;
const BLUR_TINT: BlurTint = "systemUltraThinMaterial";

const supportsNativeGlass =
  Platform.OS === "ios" && isGlassEffectAPIAvailable();

function withAlpha(color: string, alpha: number) {
  if (!color.startsWith("#")) {
    return color;
  }

  const hex = color.slice(1);
  const full =
    hex.length === 3
      ? hex
          .split("")
          .map((char) => char + char)
          .join("")
      : hex;

  const red = parseInt(full.slice(0, 2), 16);
  const green = parseInt(full.slice(2, 4), 16);
  const blue = parseInt(full.slice(4, 6), 16);

  return `rgba(${red}, ${green}, ${blue}, ${alpha})`;
}

type Props = {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  /** Glass tint color */
  color?: string;
  compact?: boolean;
};

export function GlassActionButton({
  label,
  onPress,
  disabled = false,
  color,
  compact = false,
}: Props) {
  const colorScheme = useColorScheme() ?? "light";
  const isDark = colorScheme === "dark";
  const accentColor = color ?? Colors[colorScheme].tint;
  const edgeColor = isDark
    ? "rgba(255, 255, 255, 0.12)"
    : "rgba(255, 255, 255, 0.45)";
  const glassTint = withAlpha(accentColor, isDark ? 0.16: 0.22);

  const content = (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={[styles.pressable, compact && styles.pressableCompact]}
      accessibilityRole="button"
    >
      <ThemedText
        style={[styles.label, compact && styles.labelCompact]}
        lightColor="#fff"
        darkColor="#fff"
      >
        {label}
      </ThemedText>
    </Pressable>
  );

  return (
    <View
      style={[
        styles.wrapper,
        { borderColor: edgeColor, opacity: disabled ? 0.6 : 1 },
      ]}
    >
      {supportsNativeGlass ? (
        <GlassView
          style={StyleSheet.absoluteFill}
          glassEffectStyle="clear"
          tintColor={accentColor}
          colorScheme={isDark ? "dark" : "light"}
          isInteractive
        />
      ) : (
        <>
          <BlurView
            intensity={Platform.OS === "ios" ? BLUR_INTENSITY : 60}
            tint={BLUR_TINT}
            blurMethod={
              Platform.OS === "android" ? "dimezisBlurViewSdk31Plus" : undefined
            }
            style={StyleSheet.absoluteFill}
          />
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              isDark ? styles.overlayDark : styles.overlayLight,
            ]}
          />
        </>
      )}
      {!supportsNativeGlass ? (
        <View
          pointerEvents="none"
          style={[StyleSheet.absoluteFill, { backgroundColor: glassTint }]}
        />
      ) : null}
      {content}
    </View>
  );
}

const styles = StyleSheet.create({
  wrapper: {
    borderRadius:36,
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  pressable: {
    paddingVertical: 24,
    alignItems: "center",
    justifyContent: "center",
  },
  pressableCompact: {
    paddingVertical: 14,
  },
  label: {
    color: "#fff",
    fontSize: 18,
    fontWeight: "600",
  },
  labelCompact: {
    fontSize: 16,
  },
  overlayLight: {
    backgroundColor: "rgba(255, 255, 255, 0.06)",
  },
  overlayDark: {
    backgroundColor: "rgba(0, 0, 0, 0.1)",
  },
});
