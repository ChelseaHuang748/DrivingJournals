import Ionicons from "@expo/vector-icons/Ionicons";
import { Pressable, StyleSheet, View } from "react-native";

import { GlassSurface } from "@/components/glass-surface";
import { ThemedText } from "@/components/themed-text";
import { MAP_GLASS_BORDER_RADIUS } from "@/constants/map-glass";
import { Colors } from "@/constants/theme";
import { useColorScheme } from "@/hooks/use-color-scheme";

type Props = {
  title: string;
  artist: string;
  onPress: () => void;
};

export function MapNowPlayingStrip({ title, artist, onPress }: Props) {
  const colorScheme = useColorScheme() ?? "light";
  const tint = Colors[colorScheme].tint;

  return (
    <Pressable
      onPress={onPress}
      style={styles.pressable}
      accessibilityRole="button"
      accessibilityLabel={`Now playing ${title} by ${artist}`}
    >
      {({ pressed }) => (
        <GlassSurface
          borderRadius={MAP_GLASS_BORDER_RADIUS}
          style={[styles.container, pressed ? styles.pressed : null]}
          contentStyle={styles.content}
        >
          <View style={styles.iconWrap}>
            <Ionicons name="musical-notes" size={16} color={tint} />
          </View>
          <ThemedText style={styles.trackLine} numberOfLines={1}>
            <ThemedText style={styles.title}>{title}</ThemedText>
            <ThemedText style={styles.artist}> · {artist}</ThemedText>
          </ThemedText>
          <Ionicons name="chevron-forward" size={16} color={tint} />
        </GlassSurface>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  pressable: {
    alignSelf: "stretch",
    width: "100%",
  },
  container: {
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.12,
    shadowRadius: 8,
    elevation: 4,
  },
  pressed: {
    opacity: 0.92,
  },
  content: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 10,
    paddingHorizontal: 14,
  },
  iconWrap: {
    width: 28,
    height: 28,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
  },
  trackLine: {
    flex: 1,
    fontSize: 14,
    lineHeight: 18,
  },
  title: {
    fontWeight: "600",
  },
  artist: {
    opacity: 0.75,
  },
});
