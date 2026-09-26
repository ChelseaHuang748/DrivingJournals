import { useEffect, useRef } from "react";
import { AppState, Platform, type AppStateStatus } from "react-native";

import {
  clearHeadlessLyricsState,
  headlessLyricsSync,
  seedHeadlessLyricsState,
} from "@/lib/lyrics/headless-lyrics-sync";
import {
  endLyricsLiveActivity,
  syncLyricsLiveActivity,
} from "@/lib/lyrics/lyrics-live-activity";
import { useDrivingStore } from "@/stores/driving-store";
import { useNowPlayingSyncStore } from "@/stores/now-playing-sync-store";

const BACKGROUND_LOOP_MS = 1_000;

function isBackgroundAppState(state: AppStateStatus): boolean {
  return state === "background" || state === "inactive";
}

function shouldRunBackgroundLoop(
  appState: AppStateStatus,
  isPlaying: boolean,
  isRecording: boolean,
): boolean {
  return isBackgroundAppState(appState) && (isPlaying || isRecording);
}

/**
 * Bridges Now Playing sync state to Live Activity.
 *
 * Foreground: mirror the sync store (updated every second by useNowPlayingLyrics).
 * Background: seed headless state on handoff, then run headlessLyricsSync every
 * second (local clock advance + periodic Spotify poll).
 */
export function LyricsLiveActivityController() {
  const isAuthorized = useNowPlayingSyncStore((s) => s.isAuthorized);
  const playback = useNowPlayingSyncStore((s) => s.playback);
  const lyrics = useNowPlayingSyncStore((s) => s.lyrics);
  const activeIndex = useNowPlayingSyncStore((s) => s.activeIndex);
  const playbackClock = useNowPlayingSyncStore((s) => s.playbackClock);
  const isRecording = useDrivingStore((s) => s.isRecording);

  const playbackRef = useRef(playback);
  const lyricsRef = useRef(lyrics);
  const playbackClockRef = useRef(playbackClock);
  const isRecordingRef = useRef(isRecording);

  playbackRef.current = playback;
  lyricsRef.current = lyrics;
  playbackClockRef.current = playbackClock;
  isRecordingRef.current = isRecording;

  useEffect(() => {
    if (Platform.OS !== "ios") return;

    if (!isAuthorized) {
      clearHeadlessLyricsState();
      endLyricsLiveActivity().catch(() => {});
      return;
    }

    seedHeadlessLyricsState(
      playback,
      lyrics,
      playbackClock ?? undefined,
      isRecording,
    );

    if (AppState.currentState !== "active") return;

    syncLyricsLiveActivity(
      playback,
      lyrics,
      activeIndex,
      isRecording,
    ).catch(() => {});
  }, [
    isAuthorized,
    playback,
    lyrics,
    activeIndex,
    playbackClock,
    isRecording,
  ]);

  useEffect(() => {
    if (Platform.OS !== "ios" || !isAuthorized) return;

    let loopTimer: ReturnType<typeof setInterval> | null = null;

    const stopBackgroundLoop = () => {
      if (loopTimer) clearInterval(loopTimer);
      loopTimer = null;
    };

    const handoffToHeadless = () => {
      seedHeadlessLyricsState(
        playbackRef.current,
        lyricsRef.current,
        playbackClockRef.current ?? undefined,
        isRecordingRef.current,
      );
      headlessLyricsSync().catch(() => {});
    };

    const startBackgroundLoop = () => {
      stopBackgroundLoop();
      handoffToHeadless();

      loopTimer = setInterval(() => {
        if (
          !playbackRef.current?.isPlaying &&
          !isRecordingRef.current
        ) {
          stopBackgroundLoop();
          return;
        }

        headlessLyricsSync().catch(() => {});
      }, BACKGROUND_LOOP_MS);
    };

    const handleAppStateChange = (nextState: AppStateStatus) => {
      if (nextState === "active") {
        stopBackgroundLoop();
        handoffToHeadless();
        return;
      }

      if (!isBackgroundAppState(nextState)) return;

      if (
        shouldRunBackgroundLoop(
          nextState,
          playbackRef.current?.isPlaying ?? false,
          isRecordingRef.current,
        )
      ) {
        startBackgroundLoop();
      } else {
        handoffToHeadless();
      }
    };

    if (
      shouldRunBackgroundLoop(
        AppState.currentState,
        playback?.isPlaying ?? false,
        isRecording,
      )
    ) {
      startBackgroundLoop();
    }

    const subscription = AppState.addEventListener("change", handleAppStateChange);

    return () => {
      subscription.remove();
      stopBackgroundLoop();
    };
  }, [isAuthorized, playback?.isPlaying, isRecording]);

  return null;
}
