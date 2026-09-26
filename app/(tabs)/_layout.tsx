import { Tabs } from "expo-router";
import React from "react";

import {
  GlassTabBarBackground,
  TAB_BAR_CORNER_RADIUS,
  TAB_BAR_FLOATING_MARGIN,
  TAB_BAR_HEIGHT,
  TAB_BAR_HORIZONTAL_INSET,
  TAB_BAR_TOP_PADDING,
  tabBarFloatingStyle,
} from "@/components/glass-tab-bar-background";
import { HapticTab } from "@/components/haptic-tab";
import { IconSymbol } from "@/components/ui/icon-symbol";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";
import { useTabBarThemeStore } from "@/stores/tab-bar-theme-store";
import { useSafeAreaInsets } from "react-native-safe-area-context";

export default function TabLayout() {
  const colorScheme = useColorScheme() ?? "light";
  const defaults = Colors[colorScheme];
  const tabBarOverride = useTabBarThemeStore((state) => state.override);
  const insets = useSafeAreaInsets();
  const statusBarStyle = colorScheme === "dark" ? "light" : "dark";
  const tabBarTransparent = tabBarOverride?.backgroundColor === "transparent";

  return (
    <Tabs
      screenOptions={{
        statusBarStyle,
        tabBarActiveTintColor:
          tabBarOverride?.activeTintColor ?? defaults.tint,
        tabBarInactiveTintColor:
          tabBarOverride?.inactiveTintColor ?? defaults.tabIconDefault,
        tabBarLabelStyle: {
          fontSize: 10,
          fontWeight: "500",
          marginTop: -2,
        },
        tabBarStyle: {
          backgroundColor: "transparent",
          borderTopWidth: 0,
          position: "absolute",
          paddingTop: TAB_BAR_TOP_PADDING,
          bottom: insets.bottom + TAB_BAR_FLOATING_MARGIN,
          marginHorizontal: TAB_BAR_HORIZONTAL_INSET,
          borderRadius: TAB_BAR_CORNER_RADIUS,
          overflow: "hidden" as const,
          height: TAB_BAR_HEIGHT,
          ...(tabBarTransparent
            ? { shadowOpacity: 0, elevation: 0 }
            : {
                shadowColor: tabBarFloatingStyle.shadowColor,
                shadowOffset: tabBarFloatingStyle.shadowOffset,
                shadowOpacity: tabBarFloatingStyle.shadowOpacity,
                shadowRadius: tabBarFloatingStyle.shadowRadius,
                elevation: tabBarFloatingStyle.elevation,
              }),
        },
        tabBarBackground: () => <GlassTabBarBackground />,
        headerShown: false,
        tabBarButton: HapticTab,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: "Map",
          tabBarIcon: ({ color }) => (
            <IconSymbol size={28} name="house.fill" color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="journeys"
        options={{
          title: "Journeys",
          tabBarIcon: ({ color }) => (
            <IconSymbol size={28} name="paperplane.fill" color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="now-playing"
        options={{
          title: "Now Playing",
          statusBarStyle: "light",
          tabBarIcon: ({ color }) => (
            <IconSymbol size={28} name="music.note" color={color} />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: "Settings",
          tabBarIcon: ({ color }) => (
            <IconSymbol size={28} name="gearshape.fill" color={color} />
          ),
        }}
      />
    </Tabs>
  );
}
