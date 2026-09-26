import type { LyricLine } from "@/lib/lyrics/lrc";
import type { PlaybackClock } from "@/lib/lyrics/sync";
import type { SpotifyPlayback } from "@/lib/spotify/types";
import { create } from "zustand";

type NowPlayingSyncState = {
  isAuthorized: boolean;
  playback: SpotifyPlayback | null;
  lyrics: LyricLine[];
  activeIndex: number;
  playbackClock: PlaybackClock | null;
  setSyncState: (state: Partial<Omit<NowPlayingSyncState, "setSyncState">>) => void;
  reset: () => void;
};

export const useNowPlayingSyncStore = create<NowPlayingSyncState>((set) => ({
  isAuthorized: false,
  playback: null,
  lyrics: [],
  activeIndex: 0,
  playbackClock: null,
  setSyncState: (state) => set(state),
  reset: () =>
    set({
      isAuthorized: false,
      playback: null,
      lyrics: [],
      activeIndex: 0,
      playbackClock: null,
    }),
}));
