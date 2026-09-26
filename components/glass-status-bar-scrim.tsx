import { Platform, StyleSheet, View } from "react-native";
import MaskedView from "@react-native-masked-view/masked-view";
import { BlurView, type BlurTint } from "expo-blur";
import { LinearGradient } from "expo-linear-gradient";

/** 磨砂强度 1–100，越小越透、越大越糊 */
export const STATUS_BAR_BLUR_INTENSITY = 5;

/** 磨砂材质，越薄越透：systemUltraThinMaterial → systemThinMaterial → systemMaterial */
export const STATUS_BAR_BLUR_TINT: BlurTint = "systemUltraThinMaterial";

/** 磨砂主体高度（px），仅覆盖时间行，不含刘海 full inset */
export const STATUS_BAR_BLUR_CORE_HEIGHT = 48;

/** 底部渐变淡出高度（px），越大边缘越柔 */
export const STATUS_BAR_BLUR_FADE_HEIGHT = 18;

type Props = {
  topInset: number;
  /** 覆盖 STATUS_BAR_BLUR_INTENSITY */
  intensity?: number;
  /** 覆盖 STATUS_BAR_BLUR_TINT */
  tint?: BlurTint;
  /** 覆盖 STATUS_BAR_BLUR_CORE_HEIGHT */
  coreHeight?: number;
  /** 覆盖 STATUS_BAR_BLUR_FADE_HEIGHT */
  fadeHeight?: number;
};

export function GlassStatusBarScrim({
  topInset,
  intensity = STATUS_BAR_BLUR_INTENSITY,
  tint = STATUS_BAR_BLUR_TINT,
  coreHeight = STATUS_BAR_BLUR_CORE_HEIGHT,
  fadeHeight = STATUS_BAR_BLUR_FADE_HEIGHT,
}: Props) {
  if (topInset <= 0) return null;

  const blurHeight = Math.min(topInset, coreHeight);
  const totalHeight = blurHeight + fadeHeight;
  const fadeStart = blurHeight / totalHeight;

  return (
    <View
      pointerEvents="none"
      style={[styles.container, { height: totalHeight }]}
    >
      <MaskedView
        style={StyleSheet.absoluteFill}
        maskElement={
          <LinearGradient
            colors={["#000", "#000", "transparent"]}
            locations={[0, fadeStart, 1]}
            style={StyleSheet.absoluteFill}
          />
        }
      >
        <BlurView
          intensity={intensity}
          tint={tint}
          blurMethod={
            Platform.OS === "android" ? "dimezisBlurViewSdk31Plus" : undefined
          }
          style={StyleSheet.absoluteFill}
        />
      </MaskedView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    zIndex: 8,
    overflow: "hidden",
  },
});
