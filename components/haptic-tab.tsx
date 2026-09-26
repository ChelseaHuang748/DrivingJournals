import { BottomTabBarButtonProps } from "expo-router/js-tabs";
import { PlatformPressable } from "expo-router/react-navigation";
import * as Haptics from "expo-haptics";
import type { Insets } from "react-native";

/** Extend touch targets into gaps between tabs without changing layout. */
const TAB_HIT_SLOP: Insets = {
  top: 8,
  bottom: 8,
  left: 10,
  right: 10,
};

export function HapticTab({ hitSlop, ...props }: BottomTabBarButtonProps) {
  return (
    <PlatformPressable
      {...props}
      hitSlop={hitSlop ?? TAB_HIT_SLOP}
      onPressIn={(ev) => {
        if (process.env.EXPO_OS === "ios") {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        }
        props.onPressIn?.(ev);
      }}
    />
  );
}
