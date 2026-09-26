import Ionicons from "@expo/vector-icons/Ionicons";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { Platform, StyleSheet, View } from "react-native";

import {
  weatherCodeToIconColor,
  weatherCodeToIonicon,
  weatherCodeToSFSymbol,
} from "@/lib/weather";

type Props = {
  code: number;
  size?: number;
  isDark?: boolean;
};

export function WeatherIcon({ code, size = 20, isDark = false }: Props) {
  const tint = weatherCodeToIconColor(code, isDark);

  if (Platform.OS === "ios") {
    return (
      <View style={[styles.frame, { width: size, height: size }]}>
        <SymbolView
          name={weatherCodeToSFSymbol(code) as SymbolViewProps["name"]}
          type="hierarchical"
          tintColor={tint}
          size={size}
          resizeMode="scaleAspectFit"
          style={styles.symbol}
        />
      </View>
    );
  }

  const iconName = weatherCodeToIonicon(code);

  return (
    <Ionicons
      name={iconName as keyof typeof Ionicons.glyphMap}
      size={size}
      color={tint}
    />
  );
}

const styles = StyleSheet.create({
  frame: {
    alignItems: "center",
    justifyContent: "center",
  },
  symbol: {
    width: "100%",
    height: "100%",
  },
});
