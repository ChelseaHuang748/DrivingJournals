import { StyleSheet, View } from 'react-native';

import { ThemedText } from '@/components/themed-text';
import { formatDateTime } from '@/lib/format';
import {
  formatWeatherLabel,
  getWeatherDetailRows,
} from '@/lib/weather';
import type { JourneyWeather } from '@/types/database';

type WeatherCardProps = {
  weather: JourneyWeather;
};

export function WeatherCard({ weather }: WeatherCardProps) {
  const detailRows = getWeatherDetailRows(weather);

  return (
    <View style={styles.card}>
      <ThemedText type="defaultSemiBold">Weather at start</ThemedText>
      <ThemedText type="subtitle" style={styles.condition}>
        {formatWeatherLabel(weather)}
      </ThemedText>

      {detailRows.map((row) => (
        <View key={row.label} style={styles.row}>
          <ThemedText style={styles.rowLabel}>{row.label}</ThemedText>
          <ThemedText style={styles.rowValue}>{row.value}</ThemedText>
        </View>
      ))}

      <View style={styles.row}>
        <ThemedText style={styles.rowLabel}>Recorded at</ThemedText>
        <ThemedText style={styles.rowValue}>
          {formatDateTime(weather.fetchedAt)}
        </ThemedText>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    marginTop: 8,
    paddingTop: 12,
    gap: 8,
  },
  condition: {
    marginBottom: 4,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    gap: 12,
  },
  rowLabel: {
    fontSize: 14,
    opacity: 0.7,
    flexShrink: 0,
  },
  rowValue: {
    fontSize: 14,
    flexShrink: 1,
    textAlign: 'right',
  },
});
