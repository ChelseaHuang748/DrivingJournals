import { type ReactNode } from "react";
import {
  Platform,
  StyleSheet,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import { BlurView } from "expo-blur";
import {
  GlassView,
  isGlassEffectAPIAvailable,
} from "expo-glass-effect";

import { useColorScheme } from "@/hooks/use-color-scheme";

const supportsNativeGlass =
  Platform.OS === "ios" && isGlassEffectAPIAvailable();

type Props = {
  children: ReactNode;
  style?: StyleProp<ViewStyle>;
  contentStyle?: StyleProp<ViewStyle>;
  borderRadius?: number;
  /** Full-screen overlay: no rounded corners, border, or shadow */
  edgeToEdge?: boolean;
};

export function GlassSurface({
  children,
  style,
  contentStyle,
  borderRadius = 24,
  edgeToEdge = false,
}: Props) {
  const colorScheme = useColorScheme() ?? "light";
  const isDark = colorScheme === "dark";
  const edgeColor = isDark
    ? "rgba(255, 255, 255, 0.14)"
    : "rgba(255, 255, 255, 0.72)";
  const blurTint =
    Platform.OS === "ios"
      ? isDark
        ? "systemChromeMaterialDark"
        : "systemChromeMaterialLight"
      : isDark
        ? "dark"
        : "light";

  const radius = edgeToEdge ? 0 : borderRadius;

  return (
    <View
      style={[
        styles.container,
        edgeToEdge ? styles.edgeToEdge : null,
        {
          borderRadius: radius,
          borderColor: edgeColor,
        },
        style,
      ]}
    >
      {supportsNativeGlass ? (
        <GlassView
          style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
          glassEffectStyle="regular"
          colorScheme={isDark ? "dark" : "light"}
          isInteractive
        />
      ) : (
        <>
          <BlurView
            intensity={Platform.OS === "ios" ? 100 : 80}
            tint={blurTint}
            blurMethod={
              Platform.OS === "android" ? "dimezisBlurViewSdk31Plus" : undefined
            }
            style={[StyleSheet.absoluteFill, { borderRadius: radius }]}
          />
          <View
            pointerEvents="none"
            style={[
              StyleSheet.absoluteFill,
              { borderRadius: radius },
              isDark ? styles.overlayDark : styles.overlayLight,
            ]}
          />
        </>
      )}
      <View
        style={[
          edgeToEdge ? styles.contentFill : styles.content,
          contentStyle,
        ]}
      >
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    overflow: "hidden",
    borderWidth: StyleSheet.hairlineWidth,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.14,
    shadowRadius: 12,
    elevation: 12,
  },
  edgeToEdge: {
    borderWidth: 0,
    shadowOpacity: 0,
    elevation: 0,
  },
  content: {},
  contentFill: {
    flex: 1,
  },
  overlayLight: {
    backgroundColor: "rgba(255, 255, 255, 0.18)",
  },
  overlayDark: {
    backgroundColor: "rgba(0, 0, 0, 0.22)",
  },
});
