import { StyleSheet, View } from "react-native";

import { GlassSurface } from "@/components/glass-surface";
import { ThemedText } from "@/components/themed-text";
import { WeatherIcon } from "@/components/weather-icon";
import { MAP_GLASS_BORDER_RADIUS } from "@/constants/map-glass";
import { formatWeatherTemperature } from "@/lib/weather";

type Props = {
  weather: { tempC: number; icon: string } | null;
  address: string | null;
  recordingPoints?: number;
  isDark: boolean;
};

export function MapLocationHeader({
  weather,
  address,
  recordingPoints,
  isDark,
}: Props) {
  const weatherCode = weather?.icon != null ? Number(weather.icon) : Number.NaN;

  return (
    <GlassSurface
      borderRadius={MAP_GLASS_BORDER_RADIUS}
      style={styles.container}
      contentStyle={styles.content}
    >
      {weather && !Number.isNaN(weatherCode) ? (
        <View style={styles.weatherRow}>
          <WeatherIcon code={weatherCode} isDark={isDark} />
          <ThemedText style={styles.weatherTemp}>
            {formatWeatherTemperature(weather.tempC)}
          </ThemedText>
        </View>
      ) : null}

      <ThemedText style={styles.address} numberOfLines={2}>
        {address ?? "Locating..."}
      </ThemedText>

      {recordingPoints != null ? (
        <ThemedText style={styles.meta}>Points: {recordingPoints}</ThemedText>
      ) : null}
    </GlassSurface>
  );
}

const styles = StyleSheet.create({
  container: {
    maxWidth: "100%",
    alignSelf: "flex-start",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
  },
  content: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    gap: 6,
  },
  weatherRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  weatherTemp: {
    fontSize: 15,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  address: {
    fontSize: 13,
    lineHeight: 18,
  },
  meta: {
    fontSize: 13,
    opacity: 0.8,
    fontVariant: ["tabular-nums"],
  },
});
