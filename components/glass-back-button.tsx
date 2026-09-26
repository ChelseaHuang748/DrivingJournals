import { Pressable, Platform, StyleSheet, View } from "react-native";
import { BlurView } from "expo-blur";
import {
  GlassView,
  isGlassEffectAPIAvailable,
} from "expo-glass-effect";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useRouter } from "expo-router";

import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";

const BUTTON_SIZE = 44;
export const GLASS_BACK_BUTTON_TOP_OFFSET = 8;
export const GLASS_BACK_BUTTON_SIZE = BUTTON_SIZE;
export const GLASS_BACK_BUTTON_EXPANDED_GAP = 8;

export function getGlassBackButtonTop(insetsTop: number) {
  return insetsTop + GLASS_BACK_BUTTON_TOP_OFFSET;
}

export function getJourneyPanelExpandedTop(insetsTop: number) {
  return (
    insetsTop +
    GLASS_BACK_BUTTON_TOP_OFFSET +
    GLASS_BACK_BUTTON_SIZE +
    GLASS_BACK_BUTTON_EXPANDED_GAP
  );
}

const supportsNativeGlass =
  Platform.OS === "ios" && isGlassEffectAPIAvailable();

type Props = {
  top: number;
  left?: number;
};

export function GlassBackButton({ top, left = 16 }: Props) {
  const router = useRouter();
  const colorScheme = useColorScheme() ?? "light";
  const isDark = colorScheme === "dark";
  const iconColor = Colors[colorScheme].text;

  return (
    <View
      pointerEvents="box-none"
      style={[styles.anchor, { top, left }]}
    >
      {supportsNativeGlass ? (
        <GlassView
          style={styles.button}
          glassEffectStyle="regular"
          colorScheme={isDark ? "dark" : "light"}
          isInteractive
        >
          <BackButtonContent
            iconColor={iconColor}
            onPress={() => router.back()}
          />
        </GlassView>
      ) : (
        <View style={styles.button}>
          <BlurView
            intensity={Platform.OS === "ios" ? 100 : 80}
            tint={
              Platform.OS === "ios"
                ? isDark
                  ? "systemChromeMaterialDark"
                  : "systemChromeMaterialLight"
                : isDark
                  ? "dark"
                  : "light"
            }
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
          <BackButtonContent
            iconColor={iconColor}
            onPress={() => router.back()}
          />
        </View>
      )}
    </View>
  );
}

function BackButtonContent({
  iconColor,
  onPress,
}: {
  iconColor: string;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={styles.pressable}
      accessibilityLabel="Go back"
      hitSlop={8}
    >
      <Ionicons name="chevron-back" size={24} color={iconColor} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  anchor: {
    position: "absolute",
    zIndex: 10,
  },
  button: {
    width: BUTTON_SIZE,
    height: BUTTON_SIZE,
    borderRadius: BUTTON_SIZE / 2,
    overflow: "hidden",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 6,
    elevation: 4,
  },
  pressable: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
  },
  overlayLight: {
    backgroundColor: "rgba(255, 255, 255, 0.18)",
  },
  overlayDark: {
    backgroundColor: "rgba(0, 0, 0, 0.22)",
  },
});
