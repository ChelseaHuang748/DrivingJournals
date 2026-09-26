import {
  fetchLyrics,
  lyricsParamsFromPlayback,
} from "@/lib/lyrics/fetch-lyrics";
import { computeLyricsActiveIndex } from "@/lib/lyrics/active-line";
import { type LyricLine } from "@/lib/lyrics/lrc";
import {
  resetLyricsLiveActivitySnapshot,
  syncLyricsLiveActivity,
} from "@/lib/lyrics/lyrics-live-activity";
import {
  ENDGAME_THRESHOLD_MS,
  estimateProgressMs,
  NEAR_END_THRESHOLD_MS,
  type PlaybackClock,
} from "@/lib/lyrics/sync";
import { isJourneyRecordingActive } from "@/lib/location-tracking";
import { getValidAccessToken } from "@/lib/spotify/auth";
import { fetchPlaybackState } from "@/lib/spotify/player";
import type { SpotifyPlayback } from "@/lib/spotify/types";
import { getAppSettings } from "@/lib/settings";
import { isKeychainUnavailableError } from "@/lib/network-error";

const SPOTIFY_POLL_PLAYING_MS = 6_000;
const SPOTIFY_POLL_NEAR_END_MS = 3_000;
const SPOTIFY_POLL_ENDGAME_MS = 1_500;

type HeadlessState = {
  playback: SpotifyPlayback | null;
  lyrics: LyricLine[];
  clock: PlaybackClock | null;
  lastSpotifyPollAt: number;
};

const state: HeadlessState = {
  playback: null,
  lyrics: [],
  clock: null,
  lastSpotifyPollAt: 0,
};

function playbackToClock(playback: SpotifyPlayback): PlaybackClock {
  return {
    progressMs: playback.progressMs,
    isPlaying: playback.isPlaying,
    syncedAt: Date.now(),
  };
}

function clearState(): void {
  state.playback = null;
  state.lyrics = [];
  state.clock = null;
  state.lastSpotifyPollAt = 0;
  resetLyricsLiveActivitySnapshot();
}

function freezePlaybackAsPaused(now: number): void {
  if (!state.playback) return;

  state.playback = { ...state.playback, isPlaying: false };
  if (state.clock) {
    state.clock = {
      progressMs: state.clock.progressMs,
      isPlaying: false,
      syncedAt: now,
    };
  }
}

function spotifyPollIntervalMs(playback: SpotifyPlayback | null): number {
  if (!playback?.isPlaying) {
    return SPOTIFY_POLL_PLAYING_MS;
  }

  const remainingMs = playback.track.durationMs - playback.progressMs;
  if (remainingMs <= ENDGAME_THRESHOLD_MS) {
    return SPOTIFY_POLL_ENDGAME_MS;
  }
  if (remainingMs <= NEAR_END_THRESHOLD_MS) {
    return SPOTIFY_POLL_NEAR_END_MS;
  }

  return SPOTIFY_POLL_PLAYING_MS;
}

function shouldPollSpotify(now: number): boolean {
  if (!state.playback || !state.clock) return true;

  const intervalMs = spotifyPollIntervalMs(state.playback);
  return now - state.lastSpotifyPollAt >= intervalMs;
}

function refreshEstimatedClock(now: number): void {
  if (!state.playback || !state.clock) return;

  state.clock = {
    progressMs: estimateProgressMs(state.clock),
    isPlaying: state.playback.isPlaying,
    syncedAt: now,
  };
}

async function loadLyricsForTrack(
  playback: SpotifyPlayback,
): Promise<LyricLine[]> {
  return fetchLyrics(lyricsParamsFromPlayback(playback));
}

async function pushLiveActivity(
  isRecording: boolean,
  lyricsLeadSeconds: number,
): Promise<void> {
  if (!state.playback) {
    await syncLyricsLiveActivity(null, [], 0, isRecording);
    return;
  }

  const activeIndex = computeLyricsActiveIndex(
    state.lyrics,
    state.clock,
    lyricsLeadSeconds,
  );

  await syncLyricsLiveActivity(
    state.playback,
    state.lyrics,
    activeIndex,
    isRecording,
  );
}

async function pollSpotify(
  now: number,
  isRecording: boolean,
): Promise<boolean> {
  const accessToken = await getValidAccessToken();
  if (!accessToken) {
    clearState();
    await syncLyricsLiveActivity(null, [], 0, isRecording);
    return false;
  }

  const nextPlayback = await fetchPlaybackState(accessToken);
  state.lastSpotifyPollAt = now;

  if (!nextPlayback) {
    if (state.playback) {
      freezePlaybackAsPaused(now);
      return true;
    }

    clearState();
    await syncLyricsLiveActivity(null, [], 0, isRecording);
    return false;
  }

  const trackChanged = state.playback?.track.id !== nextPlayback.track.id;

  state.playback = nextPlayback;
  state.clock = playbackToClock(nextPlayback);

  if (trackChanged || state.lyrics.length === 0) {
    if (trackChanged) {
      state.lyrics = [];
    }
    try {
      state.lyrics = await loadLyricsForTrack(nextPlayback);
    } catch {
      state.lyrics = [];
    }
  }

  return true;
}

/**
 * Background loop step: optionally poll Spotify, always advance the local
 * playback clock and push Live Activity. Safe to call every second.
 */
export async function headlessLyricsSync(): Promise<void> {
  try {
    const now = Date.now();
    const settings = await getAppSettings();
    const isRecording = await isJourneyRecordingActive();

    if (shouldPollSpotify(now)) {
      const hasPlayback = await pollSpotify(now, isRecording);
      if (!hasPlayback) return;
    } else {
      refreshEstimatedClock(now);
    }

    if (!state.playback) return;

    await pushLiveActivity(isRecording, settings.lyricsLeadSeconds);
  } catch (error) {
    if (isKeychainUnavailableError(error)) return;
    console.warn("Headless lyrics sync failed", error);
  }
}

/** Copy foreground sync-store snapshot for background handoff. */
export function seedHeadlessLyricsState(
  playback: SpotifyPlayback | null,
  lyrics: LyricLine[],
  clock?: PlaybackClock,
  isRecording?: boolean,
): void {
  if (!playback) {
    if (isRecording && state.playback) {
      freezePlaybackAsPaused(Date.now());
      return;
    }

    clearState();
    return;
  }

  state.playback = playback;
  state.lyrics = lyrics;
  state.clock = clock ?? playbackToClock(playback);
  state.lastSpotifyPollAt = Date.now();
}

export function clearHeadlessLyricsState(): void {
  clearState();
}
