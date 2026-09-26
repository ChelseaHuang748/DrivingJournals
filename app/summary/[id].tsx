import { useLocalSearchParams, useRouter } from "expo-router";
import { type ReactNode, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  View,
} from "react-native";

import { JourneyDetailPanel } from "@/components/journey-detail-panel";
import { ThemedText } from "@/components/themed-text";
import { WeatherCard } from "@/components/weather-card";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import {
  formatDateTime,
  formatDistance,
  formatDuration,
  formatSpeedKmh,
} from "@/lib/format";
import { computeSpeedStats } from "@/lib/journey-stats";
import {
  getJourneyById,
  getJourneyWeather,
  getRoutePoints,
} from "@/lib/journeys";
import type { Journey, JourneyWeather, RoutePoint } from "@/types/database";

function StatRow({
  label,
  value,
  large,
}: {
  label: string;
  value: string;
  large?: boolean;
}) {
  return (
    <View style={styles.statRow}>
      <ThemedText style={styles.statLabel}>{label}</ThemedText>
      <ThemedText type={large ? "title" : "defaultSemiBold"}>{value}</ThemedText>
    </View>
  );
}

export default function SummaryScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const router = useRouter();
  const journeyId = Number(id);
  const colorScheme = useColorScheme() ?? "light";
  const buttonBg = Colors[colorScheme].tint;

  const [journey, setJourney] = useState<Journey | null>(null);
  const [points, setPoints] = useState<RoutePoint[]>([]);
  const [weather, setWeather] = useState<JourneyWeather | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [containerHeight, setContainerHeight] = useState(0);

  useEffect(() => {
    async function load() {
      if (!journeyId || Number.isNaN(journeyId)) {
        setErrorMsg("Invalid journey.");
        setLoading(false);
        return;
      }

      try {
        const [journeyData, routePoints, weatherData] = await Promise.all([
          getJourneyById(journeyId),
          getRoutePoints(journeyId),
          getJourneyWeather(journeyId),
        ]);

        if (!journeyData) {
          setErrorMsg("Journey not found.");
          return;
        }

        setJourney(journeyData);
        setPoints(routePoints);
        setWeather(weatherData);
      } catch {
        setErrorMsg("Failed to load summary.");
      } finally {
        setLoading(false);
      }
    }

    load();
  }, [journeyId]);

  const dismiss = () => router.back();

  let panelContent: ReactNode;

  if (loading) {
    panelContent = (
      <View style={styles.centered}>
        <ActivityIndicator size="large" color={buttonBg} />
      </View>
    );
  } else if (errorMsg || !journey) {
    panelContent = (
      <View style={styles.centered}>
        <ThemedText style={styles.error}>
          {errorMsg ?? "Journey not found."}
        </ThemedText>
        <Pressable onPress={dismiss}>
          <ThemedText type="link">Go back</ThemedText>
        </Pressable>
      </View>
    );
  } else {
    const { maxSpeedMs, avgSpeedMs } = computeSpeedStats(points);
    panelContent = (
      <>
        <ThemedText type="title" style={styles.title}>
          Trip Complete
        </ThemedText>
        <ThemedText style={styles.date}>
          {formatDateTime(journey.startedAt)}
        </ThemedText>

        <StatRow
          label="Duration"
          value={formatDuration(journey.startedAt, journey.endedAt)}
          large
        />
        <StatRow label="Distance" value={formatDistance(journey.distanceM)} />
        <StatRow label="Max speed" value={formatSpeedKmh(maxSpeedMs)} />
        <StatRow label="Avg speed" value={formatSpeedKmh(avgSpeedMs)} />
        <StatRow label="GPS points" value={String(points.length)} />

        {weather ? <WeatherCard weather={weather} /> : null}

        <Pressable
          style={[styles.button, { backgroundColor: buttonBg }]}
          onPress={() => router.replace(`/journey/${journeyId}`)}
        >
          <ThemedText lightColor="#fff" darkColor="#fff" style={styles.buttonText}>
            View Full Details
          </ThemedText>
        </Pressable>

        <Pressable style={styles.secondaryButton} onPress={dismiss}>
          <ThemedText style={styles.secondaryText}>Done</ThemedText>
        </Pressable>
      </>
    );
  }

  return (
    <View
      style={styles.root}
      onLayout={(event) => {
        setContainerHeight(event.nativeEvent.layout.height);
      }}
    >
      {containerHeight > 0 ? (
        <JourneyDetailPanel
          containerHeight={containerHeight}
          initialSnap="expanded"
          onDismiss={dismiss}
        >
          {panelContent}
        </JourneyDetailPanel>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: "transparent",
  },
  centered: {
    alignItems: "center",
    paddingVertical: 32,
    gap: 12,
  },
  title: { textAlign: "center", marginBottom: 4 },
  date: { textAlign: "center", opacity: 0.7, marginBottom: 8 },
  statRow: { gap: 4, marginTop: 4 },
  statLabel: { fontSize: 14, opacity: 0.7 },
  button: {
    marginTop: 16,
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: "center",
  },
  buttonText: { fontSize: 18, fontWeight: "600" },
  secondaryButton: {
    paddingVertical: 12,
    alignItems: "center",
  },
  secondaryText: { fontSize: 16, opacity: 0.8 },
  error: { color: "#dc2626", textAlign: "center" },
});
