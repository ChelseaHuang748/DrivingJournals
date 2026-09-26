import type { SpotifyPlayback } from "@/lib/spotify/types";
import { DEFAULT_SETTINGS } from "@/lib/settings";

/** Default lyrics lead; user can override in Settings. */
export const DEFAULT_LYRICS_LEAD_SECONDS = DEFAULT_SETTINGS.lyricsLeadSeconds;

export const SYNC_INTERVAL_PLAYING_MS = 6_000;
export const SYNC_INTERVAL_NEAR_END_MS = 4_000;
export const SYNC_INTERVAL_ENDGAME_MS = 2_000;
export const SYNC_INTERVAL_IDLE_MS = 8_000;
export const SYNC_INTERVAL_BURST_MS = 3_000;

/** After track change or detected skip, poll faster for this long. */
export const BURST_AFTER_TRACK_CHANGE_MS = 45_000;

export const FORCE_SYNC_MIN_INTERVAL_MS = 1_500;

/** If API progress is this far behind local estimate, treat as skip/seek. */
export const PROGRESS_JUMP_BACK_MS = 2_500;

/** Start polling faster when this many ms remain in the track. */
export const NEAR_END_THRESHOLD_MS = 30_000;
export const ENDGAME_THRESHOLD_MS = 10_000;

export type PlaybackClock = {
  progressMs: number;
  isPlaying: boolean;
  syncedAt: number;
};

export function estimateProgressMs(clock: PlaybackClock): number {
  if (!clock.isPlaying) {
    return clock.progressMs;
  }
  return clock.progressMs + Date.now() - clock.syncedAt;
}

/** Elapsed time for lyric matching, shifted forward to feel synced with audio. */
export function getLyricsElapsedSeconds(
  estimatedProgressMs: number,
  leadSeconds = DEFAULT_LYRICS_LEAD_SECONDS,
): number {
  return estimatedProgressMs / 1000 + leadSeconds;
}

export function getSyncIntervalMs(
  playback: SpotifyPlayback | null,
  estimatedProgressMs: number,
  burstUntilMs = 0,
): number {
  if (Date.now() < burstUntilMs) {
    return SYNC_INTERVAL_BURST_MS;
  }

  if (!playback) {
    return SYNC_INTERVAL_IDLE_MS;
  }

  const durationMs = playback.track.durationMs;
  const remainingMs = durationMs - estimatedProgressMs;

  if (
    remainingMs <= ENDGAME_THRESHOLD_MS ||
    estimatedProgressMs >= durationMs - 500
  ) {
    return SYNC_INTERVAL_ENDGAME_MS;
  }

  if (remainingMs <= NEAR_END_THRESHOLD_MS) {
    return SYNC_INTERVAL_NEAR_END_MS;
  }

  return SYNC_INTERVAL_PLAYING_MS;
}

export function shouldForceSyncPlayback(
  playback: SpotifyPlayback | null,
  estimatedProgressMs: number,
  isPlaying: boolean,
  lastSyncAt: number,
): boolean {
  if (!playback || !isPlaying) {
    return false;
  }

  if (Date.now() - lastSyncAt < FORCE_SYNC_MIN_INTERVAL_MS) {
    return false;
  }

  return estimatedProgressMs >= playback.track.durationMs - 800;
}

export function shouldSyncPlayback(
  lastSyncAt: number,
  playback: SpotifyPlayback | null,
  estimatedProgressMs: number,
  burstUntilMs = 0,
): boolean {
  const interval = getSyncIntervalMs(
    playback,
    estimatedProgressMs,
    burstUntilMs,
  );
  return Date.now() - lastSyncAt >= interval;
}

export function detectPlaybackDiscontinuity(
  previousTrackId: string | null,
  nextTrackId: string,
  estimatedProgressMs: number,
  nextProgressMs: number,
): { trackChanged: boolean; progressJumpedBack: boolean } {
  const trackChanged = previousTrackId !== nextTrackId;
  const progressJumpedBack =
    !trackChanged &&
    previousTrackId != null &&
    nextProgressMs < estimatedProgressMs - PROGRESS_JUMP_BACK_MS;

  return { trackChanged, progressJumpedBack };
}

export function startBurstWindow(now = Date.now()): number {
  return now + BURST_AFTER_TRACK_CHANGE_MS;
}
