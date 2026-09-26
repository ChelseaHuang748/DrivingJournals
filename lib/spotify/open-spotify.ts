import { Linking } from "react-native";

/** Opens the Spotify app without navigating to a track (preserves playback). */
export async function openSpotifyApp(): Promise<void> {
  await Linking.openURL("spotify:");
}
