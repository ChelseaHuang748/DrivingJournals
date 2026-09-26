import "@/lib/location-tracking";
import "@/widgets/lyrics-activity";
import "react-native-gesture-handler";
import { Stack } from "expo-router";
import {
    DarkTheme,
    DefaultTheme,
    ThemeProvider,
} from "expo-router/react-navigation";
import "react-native-reanimated";

import { initDatabase } from "@/lib/db";
import * as SplashScreen from "expo-splash-screen";
import { useEffect, useState } from "react";
import { Platform, StyleSheet } from "react-native";
import { GestureHandlerRootView } from "react-native-gesture-handler";

import { LyricsLiveActivityController } from "@/components/lyrics-live-activity-controller";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { NowPlayingLyricsProvider } from "@/hooks/use-now-playing-lyrics";
import { SpotifyAuthProvider } from "@/hooks/use-spotify-auth";
import { useMusicSettingsStore } from "@/stores/music-settings-store";
import { useThemeStore } from "@/stores/theme-store";

import { useDrizzleStudio } from "expo-drizzle-studio-plugin";
import * as SQLite from "expo-sqlite";

function DrizzleStudioDev() {
  const db = SQLite.openDatabaseSync("driving_journal.db");
  useDrizzleStudio(db);
  return null;
}

export const unstable_settings = {
  anchor: "(tabs)",
};

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const hydrateTheme = useThemeStore((s) => s.hydrate);
  const hydrateMusicSettings = useMusicSettingsStore((s) => s.hydrate);
  const [appReady, setAppReady] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function prepare() {
      try {
        await Promise.all([
          hydrateTheme(),
          hydrateMusicSettings(),
          initDatabase(),
        ]);
      } finally {
        if (!cancelled) {
          setAppReady(true);
        }
      }
    }

    void prepare();

    return () => {
      cancelled = true;
    };
  }, [hydrateTheme, hydrateMusicSettings]);

  useEffect(() => {
    if (appReady) {
      SplashScreen.hideAsync().catch(() => {});
    }
  }, [appReady]);

  if (!appReady) {
    return null;
  }

  return (
    <GestureHandlerRootView style={styles.root}>
      <ThemeProvider value={colorScheme === "dark" ? DarkTheme : DefaultTheme}>
        <SpotifyAuthProvider>
          <NowPlayingLyricsProvider>
            <LyricsLiveActivityController />
            {__DEV__ && Platform.OS !== "web" && <DrizzleStudioDev />}
            <Stack screenOptions={{ headerShown: false }}>
              <Stack.Screen name="(tabs)" />
              <Stack.Screen name="journey/[id]" options={{ headerShown: false }} />
              <Stack.Screen
                name="summary/[id]"
                options={{
                  presentation: "transparentModal",
                  headerShown: false,
                  animation: "fade",
                  contentStyle: { backgroundColor: "transparent" },
                }}
              />
              <Stack.Screen
                name="modal"
                options={{ presentation: "modal", title: "Modal" }}
              />
            </Stack>
          </NowPlayingLyricsProvider>
        </SpotifyAuthProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
});
