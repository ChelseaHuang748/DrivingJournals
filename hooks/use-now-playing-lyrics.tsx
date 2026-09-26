import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";

import { useSpotifyAuth } from "@/hooks/use-spotify-auth";
import { computeLyricsActiveIndex } from "@/lib/lyrics/active-line";
import { type LyricLine } from "@/lib/lyrics/lrc";
import {
  fetchLyricsFromSource,
  fetchLyricsWithSource,
  lyricsParamsFromPlayback,
} from "@/lib/lyrics/fetch-lyrics";
import type { LyricsSourceChoice } from "@/lib/lyrics/lyrics-meta";
import type { LyricsSource } from "@/lib/lyrics/types";
import {
  detectPlaybackDiscontinuity,
  estimateProgressMs,
  shouldForceSyncPlayback,
  shouldSyncPlayback,
  startBurstWindow,
  type PlaybackClock,
} from "@/lib/lyrics/sync";
import { getValidAccessToken } from "@/lib/spotify/auth";
import { formatPlaybackControlError } from "@/lib/spotify/playback-errors";
import { showAppErrorToast } from "@/lib/toast";
import { SPOTIFY_REDIRECT_URI } from "@/lib/spotify/config";
import {
  fetchPlaybackState,
  fetchPlayerModes,
  pausePlayback,
  resumePlayback,
  seekPlayback,
  setRepeatState,
  setShuffleState,
  skipToNext,
  skipToPrevious,
} from "@/lib/spotify/player";
import type { SpotifyPlayback, SpotifyPlaybackModes } from "@/lib/spotify/types";
import { shouldIgnoreNowPlayingError } from "@/lib/network-error";
import { useMusicSettingsStore } from "@/stores/music-settings-store";
import { useNowPlayingSyncStore } from "@/stores/now-playing-sync-store";

const TICK_INTERVAL_MS = 1_000;
const PREVIOUS_RESTART_THRESHOLD_MS = 3_000;

type LyricsDisplayOverride = {
  trackId: string;
  source: LyricsSource;
  lines: LyricLine[];
};

type NowPlayingLyricsContextValue = {
  isAuthorized: boolean;
  isConnecting: boolean;
  isLoadingLyrics: boolean;
  isLoadingDisplayLyrics: boolean;
  isControllingPlayback: boolean;
  playback: SpotifyPlayback | null;
  shuffle: boolean;
  isRepeatTrack: boolean;
  lyrics: LyricLine[];
  activeIndex: number;
  displayLyrics: LyricLine[];
  displayActiveIndex: number;
  autoLyricsSource: LyricsSource | null;
  displayLyricsSource: LyricsSource | null;
  isDisplaySourceOverride: boolean;
  redirectUri: string;
  connectSpotify: () => Promise<void>;
  disconnectSpotify: () => Promise<void>;
  skipToPreviousTrack: () => Promise<void>;
  skipToNextTrack: () => Promise<void>;
  togglePlayPause: () => Promise<void>;
  toggleShuffle: () => Promise<void>;
  toggleRepeatTrack: () => Promise<void>;
  seekToProgressMs: (positionMs: number) => Promise<void>;
  selectLyricsSource: (choice: LyricsSourceChoice) => Promise<void>;
};

const NowPlayingLyricsContext =
  createContext<NowPlayingLyricsContextValue | null>(null);

export function NowPlayingLyricsProvider({
  children,
}: {
  children: ReactNode;
}) {
  const {
    isAuthorized,
    isConnecting,
    error: authError,
    connectSpotify,
    disconnectSpotify,
    refreshAuthorization,
  } = useSpotifyAuth();

  const lyricsLeadSeconds = useMusicSettingsStore((s) => s.lyricsLeadSeconds);
  const setSyncState = useNowPlayingSyncStore((s) => s.setSyncState);
  const resetSyncState = useNowPlayingSyncStore((s) => s.reset);

  const [isLoadingLyrics, setIsLoadingLyrics] = useState(false);
  const [isLoadingDisplayLyrics, setIsLoadingDisplayLyrics] = useState(false);
  const [isControllingPlayback, setIsControllingPlayback] = useState(false);
  const [playback, setPlayback] = useState<SpotifyPlayback | null>(null);
  const [shuffle, setShuffle] = useState(false);
  const [isRepeatTrack, setIsRepeatTrack] = useState(false);
  const [lyrics, setLyrics] = useState<LyricLine[]>([]);
  const [activeIndex, setActiveIndex] = useState(0);
  const [autoLyricsSource, setAutoLyricsSource] = useState<LyricsSource | null>(
    null,
  );
  const [displayOverride, setDisplayOverride] =
    useState<LyricsDisplayOverride | null>(null);
  const [displayActiveIndex, setDisplayActiveIndex] = useState(0);

  const playbackClockRef = useRef<PlaybackClock>({
    progressMs: 0,
    isPlaying: false,
    syncedAt: Date.now(),
  });
  const playbackRef = useRef<SpotifyPlayback | null>(null);
  const currentTrackIdRef = useRef<string | null>(null);
  const lastSyncAtRef = useRef(0);
  const burstUntilRef = useRef(0);
  const lyricsLeadRef = useRef(lyricsLeadSeconds);
  const lastAuthErrorRef = useRef<string | null>(null);

  lyricsLeadRef.current = lyricsLeadSeconds;

  const notifyError = useCallback((message: string) => {
    showAppErrorToast(message);
  }, []);

  useEffect(() => {
    if (authError && authError !== lastAuthErrorRef.current) {
      showAppErrorToast(authError);
    }
    lastAuthErrorRef.current = authError;
  }, [authError]);

  const applyPlayback = useCallback((next: SpotifyPlayback) => {
    playbackClockRef.current = {
      progressMs: next.progressMs,
      isPlaying: next.isPlaying,
      syncedAt: Date.now(),
    };
    playbackRef.current = next;
    setPlayback(next);
  }, []);

  const clearPlayback = useCallback(() => {
    playbackRef.current = null;
    setPlayback(null);
    setShuffle(false);
    setIsRepeatTrack(false);
  }, []);

  const applyPlaybackModes = useCallback((modes: SpotifyPlaybackModes) => {
    setShuffle(modes.shuffle);
    setIsRepeatTrack(modes.repeat === "track");
  }, []);

  const updateActiveLineFor = useCallback(
    (lines: LyricLine[], setter: (index: number) => void) => {
      setter(
        computeLyricsActiveIndex(
          lines,
          playbackClockRef.current,
          lyricsLeadRef.current,
        ),
      );
    },
    [],
  );

  const updateActiveLine = useCallback(() => {
    updateActiveLineFor(lyrics, setActiveIndex);
  }, [lyrics, updateActiveLineFor]);

  const updateDisplayActiveLine = useCallback(
    (lines: LyricLine[]) => {
      updateActiveLineFor(lines, setDisplayActiveIndex);
    },
    [updateActiveLineFor],
  );

  const clearDisplayOverride = useCallback(() => {
    setDisplayOverride(null);
    setDisplayActiveIndex(0);
  }, []);

  const loadLyricsForTrack = useCallback(
    async (next: SpotifyPlayback) => {
      setIsLoadingLyrics(true);
      clearDisplayOverride();
      try {
        const result = await fetchLyricsWithSource(lyricsParamsFromPlayback(next));
        setLyrics(result.lines);
        setAutoLyricsSource(result.source);
        updateActiveLineFor(result.lines, setActiveIndex);
        updateActiveLineFor(result.lines, setDisplayActiveIndex);
      } catch (loadError) {
        if (shouldIgnoreNowPlayingError(loadError)) return;
        setLyrics([]);
        setAutoLyricsSource(null);
        setDisplayActiveIndex(0);
      } finally {
        setIsLoadingLyrics(false);
      }
    },
    [clearDisplayOverride, updateActiveLineFor],
  );

  const syncFromSpotify = useCallback(async () => {
    const accessToken = await getValidAccessToken();
    if (!accessToken) {
      await refreshAuthorization();
      clearPlayback();
      setLyrics([]);
      setAutoLyricsSource(null);
      clearDisplayOverride();
      return;
    }

    const estimatedBeforeSync = estimateProgressMs(playbackClockRef.current);
    const [nextPlayback, modes] = await Promise.all([
      fetchPlaybackState(accessToken),
      fetchPlayerModes(accessToken),
    ]);
    lastSyncAtRef.current = Date.now();

    if (!nextPlayback) {
      if (playbackRef.current) {
        applyPlayback({ ...playbackRef.current, isPlaying: false });
        return;
      }

      clearPlayback();
      setLyrics([]);
      setAutoLyricsSource(null);
      clearDisplayOverride();
      currentTrackIdRef.current = null;
      burstUntilRef.current = startBurstWindow();
      return;
    }

    const { trackChanged, progressJumpedBack } = detectPlaybackDiscontinuity(
      currentTrackIdRef.current,
      nextPlayback.track.id,
      estimatedBeforeSync,
      nextPlayback.progressMs,
    );

    if (trackChanged || progressJumpedBack) {
      burstUntilRef.current = startBurstWindow();
    }

    currentTrackIdRef.current = nextPlayback.track.id;
    applyPlayback(nextPlayback);
    if (modes) {
      applyPlaybackModes(modes);
    }

    if (trackChanged) {
      setLyrics([]);
      setActiveIndex(0);
      setAutoLyricsSource(null);
      clearDisplayOverride();
      await loadLyricsForTrack(nextPlayback);
    } else if (progressJumpedBack) {
      updateActiveLine();
    }
  }, [
    applyPlayback,
    applyPlaybackModes,
    clearPlayback,
    clearDisplayOverride,
    loadLyricsForTrack,
    updateActiveLine,
    refreshAuthorization,
  ]);

  const isDisplaySourceOverride =
    displayOverride != null &&
    playback != null &&
    displayOverride.trackId === playback.track.id;

  const displayLyrics = isDisplaySourceOverride ? displayOverride.lines : lyrics;

  const displayLyricsSource = isDisplaySourceOverride
    ? displayOverride.source
    : autoLyricsSource;

  const selectLyricsSource = useCallback(
    async (choice: LyricsSourceChoice) => {
      const currentPlayback = playbackRef.current;
      if (!currentPlayback) return;

      if (choice === "auto") {
        clearDisplayOverride();
        updateDisplayActiveLine(lyrics);
        return;
      }

      setIsLoadingDisplayLyrics(true);
      try {
        const lines = await fetchLyricsFromSource(
          lyricsParamsFromPlayback(currentPlayback),
          choice,
        );
        if (lines.length === 0) {
          notifyError(`No lyrics found from ${choice}.`);
          return;
        }

        setDisplayOverride({
          trackId: currentPlayback.track.id,
          source: choice,
          lines,
        });
        updateDisplayActiveLine(lines);
      } catch (sourceError) {
        if (shouldIgnoreNowPlayingError(sourceError)) return;
        notifyError(
          sourceError instanceof Error
            ? sourceError.message
            : "Failed to load lyrics from source.",
        );
      } finally {
        setIsLoadingDisplayLyrics(false);
      }
    },
    [clearDisplayOverride, lyrics, updateDisplayActiveLine, notifyError],
  );

  const syncFromSpotifyRef = useRef(syncFromSpotify);
  syncFromSpotifyRef.current = syncFromSpotify;

  const skipToNextTrack = useCallback(async () => {
    if (isControllingPlayback) return;

    setIsControllingPlayback(true);
    try {
      const accessToken = await getValidAccessToken();
      if (!accessToken) {
        await refreshAuthorization();
        return;
      }

      await skipToNext(accessToken);
      burstUntilRef.current = startBurstWindow();
      await syncFromSpotifyRef.current();
    } catch (skipError) {
      if (shouldIgnoreNowPlayingError(skipError)) return;
      notifyError(formatPlaybackControlError(skipError));
    } finally {
      setIsControllingPlayback(false);
    }
  }, [isControllingPlayback, refreshAuthorization]);

  const skipToPreviousTrack = useCallback(async () => {
    if (isControllingPlayback || !playbackRef.current) return;

    setIsControllingPlayback(true);
    try {
      const accessToken = await getValidAccessToken();
      if (!accessToken) {
        await refreshAuthorization();
        return;
      }

      const progressMs = estimateProgressMs(playbackClockRef.current);

      if (progressMs > PREVIOUS_RESTART_THRESHOLD_MS) {
        await seekPlayback(accessToken, 0);
        applyPlayback({
          ...playbackRef.current,
          progressMs: 0,
        });
        burstUntilRef.current = startBurstWindow();
        updateActiveLine();
        updateDisplayActiveLine(displayLyrics);
      } else {
        await skipToPrevious(accessToken);
        burstUntilRef.current = startBurstWindow();
      }

      await syncFromSpotifyRef.current();
    } catch (previousError) {
      if (shouldIgnoreNowPlayingError(previousError)) return;
      notifyError(formatPlaybackControlError(previousError));
    } finally {
      setIsControllingPlayback(false);
    }
  }, [
    isControllingPlayback,
    refreshAuthorization,
    applyPlayback,
    updateActiveLine,
    updateDisplayActiveLine,
    displayLyrics,
  ]);

  const togglePlayPause = useCallback(async () => {
    if (isControllingPlayback || !playbackRef.current) return;

    setIsControllingPlayback(true);
    try {
      const accessToken = await getValidAccessToken();
      if (!accessToken) {
        await refreshAuthorization();
        return;
      }

      if (playbackRef.current.isPlaying) {
        await pausePlayback(accessToken);
      } else {
        await resumePlayback(accessToken);
      }

      burstUntilRef.current = startBurstWindow();
      await syncFromSpotifyRef.current();
    } catch (toggleError) {
      if (shouldIgnoreNowPlayingError(toggleError)) return;
      notifyError(formatPlaybackControlError(toggleError));
    } finally {
      setIsControllingPlayback(false);
    }
  }, [isControllingPlayback, refreshAuthorization]);

  const toggleShuffle = useCallback(async () => {
    if (isControllingPlayback || !playbackRef.current) return;

    setIsControllingPlayback(true);
    try {
      const accessToken = await getValidAccessToken();
      if (!accessToken) {
        await refreshAuthorization();
        return;
      }

      const nextShuffle = !shuffle;
      await setShuffleState(accessToken, nextShuffle);
      setShuffle(nextShuffle);
    } catch (shuffleError) {
      if (shouldIgnoreNowPlayingError(shuffleError)) return;
      notifyError(formatPlaybackControlError(shuffleError));
    } finally {
      setIsControllingPlayback(false);
    }
  }, [isControllingPlayback, refreshAuthorization, shuffle]);

  const toggleRepeatTrack = useCallback(async () => {
    if (isControllingPlayback || !playbackRef.current) return;

    setIsControllingPlayback(true);
    try {
      const accessToken = await getValidAccessToken();
      if (!accessToken) {
        await refreshAuthorization();
        return;
      }

      const nextRepeatTrack = !isRepeatTrack;
      await setRepeatState(accessToken, nextRepeatTrack ? "track" : "off");
      setIsRepeatTrack(nextRepeatTrack);
    } catch (repeatError) {
      if (shouldIgnoreNowPlayingError(repeatError)) return;
      notifyError(formatPlaybackControlError(repeatError));
    } finally {
      setIsControllingPlayback(false);
    }
  }, [isControllingPlayback, refreshAuthorization, isRepeatTrack]);

  const seekToProgressMs = useCallback(
    async (positionMs: number) => {
      if (isControllingPlayback || !playbackRef.current) return;

      const durationMs = playbackRef.current.track.durationMs;
      const clampedMs = Math.max(0, Math.min(durationMs, positionMs));

      setIsControllingPlayback(true);
      try {
        const accessToken = await getValidAccessToken();
        if (!accessToken) {
          await refreshAuthorization();
          return;
        }

        await seekPlayback(accessToken, clampedMs);
        applyPlayback({
          ...playbackRef.current,
          progressMs: clampedMs,
        });
        burstUntilRef.current = startBurstWindow();
        updateActiveLine();
        updateDisplayActiveLine(displayLyrics);
        await syncFromSpotifyRef.current();
      } catch (seekError) {
        if (shouldIgnoreNowPlayingError(seekError)) return;
        notifyError(formatPlaybackControlError(seekError));
      } finally {
        setIsControllingPlayback(false);
      }
    },
    [
      isControllingPlayback,
      refreshAuthorization,
      applyPlayback,
      updateActiveLine,
      updateDisplayActiveLine,
      displayLyrics,
    ],
  );

  const runSyncIfNeeded = useCallback(() => {
    const clock = playbackClockRef.current;
    const estimatedMs = estimateProgressMs(clock);
    const shouldSync =
      shouldForceSyncPlayback(
        playbackRef.current,
        estimatedMs,
        clock.isPlaying,
        lastSyncAtRef.current,
      ) ||
      shouldSyncPlayback(
        lastSyncAtRef.current,
        playbackRef.current,
        estimatedMs,
        burstUntilRef.current,
      );

    if (shouldSync) {
      syncFromSpotifyRef.current().catch((syncError) => {
        if (shouldIgnoreNowPlayingError(syncError)) return;
        notifyError(
          syncError instanceof Error
            ? syncError.message
            : "Failed to sync Spotify playback.",
        );
      });
    }
  }, [notifyError]);

  useEffect(() => {
    if (!isAuthorized) return;

    syncFromSpotifyRef.current().catch((syncError) => {
      if (shouldIgnoreNowPlayingError(syncError)) return;
      notifyError(
        syncError instanceof Error
          ? syncError.message
          : "Failed to sync Spotify playback.",
      );
    });
  }, [isAuthorized, notifyError]);

  useEffect(() => {
    if (!isAuthorized) return;

    const tickTimer = setInterval(() => {
      if (lyrics.length > 0) {
        updateActiveLine();
      }
      if (displayLyrics.length > 0) {
        updateDisplayActiveLine(displayLyrics);
      }
      setSyncState({ playbackClock: playbackClockRef.current });
      runSyncIfNeeded();
    }, TICK_INTERVAL_MS);

    return () => clearInterval(tickTimer);
  }, [
    isAuthorized,
    lyrics,
    displayLyrics,
    updateActiveLine,
    updateDisplayActiveLine,
    runSyncIfNeeded,
    setSyncState,
  ]);

  useEffect(() => {
    if (lyrics.length > 0) {
      updateActiveLine();
    }
    if (displayLyrics.length > 0) {
      updateDisplayActiveLine(displayLyrics);
    }
  }, [
    lyricsLeadSeconds,
    lyrics,
    displayLyrics,
    updateActiveLine,
    updateDisplayActiveLine,
  ]);

  useEffect(() => {
    setSyncState({
      isAuthorized,
      playback,
      lyrics,
      activeIndex,
      playbackClock: playbackClockRef.current,
    });
  }, [isAuthorized, playback, lyrics, activeIndex, setSyncState]);

  const handleDisconnect = useCallback(async () => {
    await disconnectSpotify();
    clearPlayback();
    setLyrics([]);
    setActiveIndex(0);
    setAutoLyricsSource(null);
    clearDisplayOverride();
    currentTrackIdRef.current = null;
    lastSyncAtRef.current = 0;
    burstUntilRef.current = 0;
    resetSyncState();
  }, [disconnectSpotify, clearPlayback, resetSyncState]);

  const value = useMemo<NowPlayingLyricsContextValue>(
    () => ({
      isAuthorized,
      isConnecting,
      isLoadingLyrics,
      isLoadingDisplayLyrics,
      isControllingPlayback,
      playback,
      shuffle,
      isRepeatTrack,
      lyrics,
      activeIndex,
      displayLyrics,
      displayActiveIndex,
      autoLyricsSource,
      displayLyricsSource,
      isDisplaySourceOverride,
      redirectUri: SPOTIFY_REDIRECT_URI,
      connectSpotify,
      disconnectSpotify: handleDisconnect,
      skipToPreviousTrack,
      skipToNextTrack,
      togglePlayPause,
      toggleShuffle,
      toggleRepeatTrack,
      seekToProgressMs,
      selectLyricsSource,
    }),
    [
      isAuthorized,
      isConnecting,
      isLoadingLyrics,
      isLoadingDisplayLyrics,
      isControllingPlayback,
      playback,
      shuffle,
      isRepeatTrack,
      lyrics,
      activeIndex,
      displayLyrics,
      displayActiveIndex,
      autoLyricsSource,
      displayLyricsSource,
      isDisplaySourceOverride,
      connectSpotify,
      handleDisconnect,
      skipToPreviousTrack,
      skipToNextTrack,
      togglePlayPause,
      toggleShuffle,
      toggleRepeatTrack,
      seekToProgressMs,
      selectLyricsSource,
    ],
  );

  return (
    <NowPlayingLyricsContext.Provider value={value}>
      {children}
    </NowPlayingLyricsContext.Provider>
  );
}

export function useNowPlayingLyrics() {
  const context = useContext(NowPlayingLyricsContext);
  if (!context) {
    throw new Error(
      "useNowPlayingLyrics must be used within NowPlayingLyricsProvider",
    );
  }
  return context;
}
