import { Platform } from "react-native";

import type { LyricLine } from "@/lib/lyrics/lrc";
import type { SpotifyPlayback } from "@/lib/spotify/types";
import LyricsActivity, {
  type LyricsActivityProps,
} from "@/widgets/lyrics-activity";
import type { LiveActivity } from "expo-widgets";

let activityInstance: LiveActivity<LyricsActivityProps> | null = null;
let lastSnapshot = "";

export function shouldEndLyricsLiveActivity(
  playback: SpotifyPlayback | null,
  isRecording: boolean,
): boolean {
  if (isRecording) return false;
  return !playback || !playback.isPlaying;
}

function getTrackedInstances(): LiveActivity<LyricsActivityProps>[] {
  return LyricsActivity.getInstances();
}

async function endInstance(
  instance: LiveActivity<LyricsActivityProps>,
): Promise<void> {
  try {
    await instance.end("immediate");
  } catch {
    // Live Activity may already be dismissed by the system.
  }
}

async function reconcileActivityInstances(): Promise<void> {
  const instances = getTrackedInstances();
  if (instances.length === 0) {
    activityInstance = null;
    return;
  }

  if (
    activityInstance &&
    instances.some((instance) => instance === activityInstance)
  ) {
    for (const instance of instances) {
      if (instance !== activityInstance) {
        await endInstance(instance);
      }
    }
    return;
  }

  const primary = instances[instances.length - 1];
  for (const instance of instances) {
    if (instance !== primary) {
      await endInstance(instance);
    }
  }
  activityInstance = primary;
}

function lineAt(lyrics: LyricLine[], index: number): string {
  if (index < 0 || index >= lyrics.length) return "";
  return lyrics[index]?.text ?? "";
}

function buildProps(
  playback: SpotifyPlayback,
  lyrics: LyricLine[],
  activeIndex: number,
): LyricsActivityProps {
  if (lyrics.length === 0) {
    return {
      trackId: playback.track.id,
      prevLine: "",
      currentLine: "No lyrics found",
      nextLine: playback.track.title,
      isPlaying: playback.isPlaying,
    };
  }

  return {
    trackId: playback.track.id,
    prevLine: lineAt(lyrics, activeIndex - 1),
    currentLine: lineAt(lyrics, activeIndex),
    nextLine: lineAt(lyrics, activeIndex + 1),
    isPlaying: playback.isPlaying,
  };
}

function buildSnapshot(props: LyricsActivityProps): string {
  return `${props.trackId}|${props.prevLine}|${props.currentLine}|${props.nextLine}|${props.isPlaying}`;
}

export async function endLyricsLiveActivity(): Promise<void> {
  const instances = getTrackedInstances();
  for (const instance of instances) {
    await endInstance(instance);
  }

  activityInstance = null;
  lastSnapshot = "";
}

export async function syncLyricsLiveActivity(
  playback: SpotifyPlayback | null,
  lyrics: LyricLine[],
  activeIndex: number,
  isRecording: boolean,
): Promise<void> {
  if (Platform.OS !== "ios") return;

  if (shouldEndLyricsLiveActivity(playback, isRecording)) {
    await endLyricsLiveActivity();
    return;
  }

  if (!playback) return;

  await reconcileActivityInstances();

  const props = buildProps(
    playback,
    lyrics,
    lyrics.length > 0 ? activeIndex : 0,
  );
  const snapshot = buildSnapshot(props);
  if (snapshot === lastSnapshot && activityInstance) return;

  try {
    if (!activityInstance) {
      activityInstance = LyricsActivity.start(
        props,
        "drivingjournal://now-playing",
      );
      lastSnapshot = snapshot;
      await reconcileActivityInstances();
      return;
    }

    await activityInstance.update(props);
    lastSnapshot = snapshot;
  } catch (error) {
    console.warn("Lyrics Live Activity sync failed", error);
    activityInstance = null;
    lastSnapshot = "";
    await reconcileActivityInstances();
  }
}

export function resetLyricsLiveActivitySnapshot(): void {
  lastSnapshot = "";
}
