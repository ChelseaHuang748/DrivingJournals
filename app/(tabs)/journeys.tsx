import { useCallback, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Pressable,
  RefreshControl,
  SectionList,
  StyleSheet,
  View,
} from "react-native";
import { Swipeable } from "react-native-gesture-handler";
import { useFocusEffect, useRouter } from "expo-router";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";

import { ThemedText } from "@/components/themed-text";
import { ThemedView } from "@/components/themed-view";
import { WeatherIcon } from "@/components/weather-icon";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useTabBarBottomInset } from "@/hooks/use-tab-bar-bottom-inset";
import { resolveJourneyListItemTitle } from "@/lib/geocoding";
import { groupJourneysByDate, type JourneySection } from "@/lib/journey-sections";
import {
  deleteJourney,
  listJourneysForList,
  updateJourneyTitle,
  type JourneyListItem,
} from "@/lib/journeys";
import { formatDateAndTime, formatDuration, formatDistance } from "@/lib/format";
import { formatWeatherTemperature } from "@/lib/weather";

export default function JourneysScreen() {
  const router = useRouter();
  const tabBarBottomInset = useTabBarBottomInset(16);
  const colorScheme = useColorScheme() ?? "light";
  const isDark = colorScheme === "dark";
  const tint = Colors[colorScheme].tint;
  const pageBackground = isDark ? "#000000" : "#F2F2F7";
  const cardBackground = isDark ? "#1C1C1E" : "#FFFFFF";
  const metaColor = isDark ? "#9ca3af" : "#6b7280";
  const swipeableRefs = useRef<Map<number, Swipeable | null>>(new Map());
  const hasLoadedRef = useRef(false);

  const [journeys, setJourneys] = useState<JourneyListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const sections = useMemo(() => groupJourneysByDate(journeys), [journeys]);

  const resolveMissingTitles = useCallback(async (items: JourneyListItem[]) => {
    for (const item of items) {
      if (item.title) continue;

      const title = await resolveJourneyListItemTitle(item, updateJourneyTitle);
      if (!title) continue;

      setJourneys((current) =>
        current.map((journey) =>
          journey.id === item.id ? { ...journey, title } : journey,
        ),
      );
    }
  }, []);

  const loadJourneys = useCallback(async (isRefresh = false) => {
    const showInitialLoader = !hasLoadedRef.current;

    try {
      if (isRefresh) {
        setRefreshing(true);
      } else if (showInitialLoader) {
        setLoading(true);
      }

      setErrorMsg(null);
      const data = await listJourneysForList();
      setJourneys(data);
      hasLoadedRef.current = true;
      void resolveMissingTitles(data.filter((item) => !item.title));
    } catch {
      if (showInitialLoader) {
        setErrorMsg("Failed to load journeys.");
      }
    } finally {
      if (showInitialLoader) {
        setLoading(false);
      }
      setRefreshing(false);
    }
  }, [resolveMissingTitles]);

  useFocusEffect(
    useCallback(() => {
      loadJourneys();
    }, [loadJourneys]),
  );

  const closeOtherSwipeables = useCallback((openId: number) => {
    swipeableRefs.current.forEach((ref, id) => {
      if (id !== openId) {
        ref?.close();
      }
    });
  }, []);

  const confirmDeleteJourney = useCallback((journey: JourneyListItem) => {
    swipeableRefs.current.get(journey.id)?.close();

    Alert.alert(
      "Delete journey?",
      "This trip will be permanently deleted.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteJourney(journey.id);
              setJourneys((current) =>
                current.filter((item) => item.id !== journey.id),
              );
            } catch {
              Alert.alert("Failed to delete journey.");
            }
          },
        },
      ],
    );
  }, []);

  function renderItem({ item }: { item: JourneyListItem }) {
    return (
      <View style={styles.swipeRow}>
        <Swipeable
          ref={(ref) => {
            swipeableRefs.current.set(item.id, ref);
          }}
          overshootRight={false}
          onSwipeableWillOpen={() => closeOtherSwipeables(item.id)}
          renderRightActions={() => (
            <Pressable
              style={styles.deleteAction}
              onPress={() => confirmDeleteJourney(item)}
              accessibilityLabel="Delete journey"
            >
              <ThemedText style={styles.deleteActionText}>Delete</ThemedText>
            </Pressable>
          )}
        >
          <Pressable
            style={({ pressed }) => [
              styles.card,
              {
                backgroundColor: cardBackground,
                opacity: pressed ? 0.92 : 1,
              },
            ]}
            onPress={() => router.push(`/journey/${item.id}`)}
          >
            <ThemedText type="defaultSemiBold" numberOfLines={2}>
              {item.title ?? "Loading route..."}
            </ThemedText>

            <View style={styles.metaRow}>
              <Ionicons name="time-outline" size={14} color={metaColor} />
              <ThemedText style={styles.meta}>
                {formatDateAndTime(item.startedAt)}
              </ThemedText>
            </View>

            <View style={styles.metaRow}>
              <Ionicons name="timer-outline" size={14} color={metaColor} />
              <ThemedText style={styles.meta}>
                {formatDuration(item.startedAt, item.endedAt)}
              </ThemedText>
              <Ionicons
                name="navigate-outline"
                size={14}
                color={metaColor}
                style={styles.metaIconSpaced}
              />
              <ThemedText style={styles.meta}>
                {formatDistance(item.distanceM)}
              </ThemedText>
            </View>
          </Pressable>
        </Swipeable>
      </View>
    );
  }

  function renderSectionHeader({ section }: { section: JourneySection }) {
    const weatherCode =
      section.weather?.icon != null ? Number(section.weather.icon) : Number.NaN;

    return (
      <View style={styles.sectionHeader}>
        <ThemedText type="defaultSemiBold" style={styles.sectionTitle}>
          {section.title}
        </ThemedText>
        {section.weather && !Number.isNaN(weatherCode) ? (
          <View style={styles.sectionWeather}>
            <WeatherIcon
              code={weatherCode}
              size={16}
              isDark={isDark}
            />
            <ThemedText style={styles.sectionWeatherTemp}>
              {formatWeatherTemperature(section.weather.tempC)}
            </ThemedText>
          </View>
        ) : null}
      </View>
    );
  }

  return (
    <ThemedView
      style={styles.container}
      lightColor={pageBackground}
      darkColor={pageBackground}
    >
      <SafeAreaView style={styles.safeArea} edges={["top"]}>
        <ThemedText type="title" style={styles.title}>
          Journeys
        </ThemedText>

        {loading ? (
          <ActivityIndicator size="large" color={tint} style={styles.loader} />
        ) : errorMsg ? (
          <ThemedText style={styles.error}>{errorMsg}</ThemedText>
        ) : (
          <SectionList
            sections={sections}
            keyExtractor={(item) => String(item.id)}
            renderItem={renderItem}
            renderSectionHeader={renderSectionHeader}
            stickySectionHeadersEnabled={false}
            showsVerticalScrollIndicator={false}
            style={{ backgroundColor: pageBackground }}
            contentContainerStyle={
              journeys.length === 0
                ? styles.emptyContainer
                : [styles.list, { paddingBottom: tabBarBottomInset }]
            }
            ListEmptyComponent={
              <ThemedText style={styles.empty}>
                No completed journeys yet.
              </ThemedText>
            }
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => loadJourneys(true)}
                tintColor={tint}
              />
            }
          />
        )}
      </SafeAreaView>
    </ThemedView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safeArea: { flex: 1, paddingHorizontal: 16 },
  title: { marginVertical: 12 },
  loader: { flex: 1, justifyContent: "center" },
  list: {},
  sectionHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 8,
    marginTop: 4,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 14,
    opacity: 0.7,
    flexShrink: 1,
  },
  sectionWeather: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  sectionWeatherTemp: {
    fontSize: 14,
    fontWeight: "600",
    fontVariant: ["tabular-nums"],
  },
  emptyContainer: {
    flexGrow: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  empty: { textAlign: "center", opacity: 0.6 },
  error: { textAlign: "center", color: "#dc2626" },
  swipeRow: {
    marginBottom: 12,
    borderRadius: 24,
    overflow: "hidden",
  },
  card: {
    padding: 16,
    gap: 3,
  },
  deleteAction: {
    width: 88,
    backgroundColor: "#dc2626",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "stretch",
  },
  deleteActionText: {
    color: "#ffffff",
    fontWeight: "600",
  },
  meta: { fontSize: 14, opacity: 0.8 },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  metaIconSpaced: {
    marginLeft: 8,
  },
});
