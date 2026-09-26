import type { LyricLine } from "@/lib/lyrics/lrc";

export type LyricsSource = "lrclib" | "netease" | "kugou" | "lyrics.ovh";

export type LyricsFetchParams = {
  trackName: string;
  artistName: string;
  albumName?: string;
  durationSeconds?: number;
};

export type LyricsProvider = {
  name: LyricsSource;
  fetch: (params: LyricsFetchParams) => Promise<LyricLine[]>;
};
