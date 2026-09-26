import type { LyricLine } from "@/lib/lyrics/lrc";
import type { LyricsFetchParams, LyricsSource } from "@/lib/lyrics/types";

export function formatLyricsSourceLabel(source: LyricsSource): string {
  switch (source) {
    case "lrclib":
      return "LRCLIB";
    case "netease":
      return "网易云";
    case "kugou":
      return "酷狗";
    case "lyrics.ovh":
      return "lyrics.ovh";
  }
}

export function buildLyricsMetaLine(
  params: LyricsFetchParams,
  source: LyricsSource,
): LyricLine {
  return {
    time: 0,
    text: `${params.trackName} - ${params.artistName} · ${formatLyricsSourceLabel(source)}`,
    isMeta: true,
  };
}

export function withLyricsMetaLine(
  lines: LyricLine[],
  params: LyricsFetchParams,
  source: LyricsSource,
): LyricLine[] {
  return [buildLyricsMetaLine(params, source), ...lines];
}

export type LyricsSourceChoice = LyricsSource | "auto";

export const LYRICS_SOURCE_CHOICES: {
  value: LyricsSourceChoice;
  label: string;
}[] = [
  { value: "auto", label: "Auto" },
  { value: "lrclib", label: "LRCLIB" },
  { value: "netease", label: "网易云" },
  { value: "kugou", label: "酷狗" },
  { value: "lyrics.ovh", label: "lyrics.ovh" },
];
