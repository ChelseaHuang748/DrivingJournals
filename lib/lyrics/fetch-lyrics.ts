import { fetchKugouLyrics } from "@/lib/lyrics/kugou";
import { fetchLrclibLyrics } from "@/lib/lyrics/lrclib";
import { withLyricsMetaLine } from "@/lib/lyrics/lyrics-meta";
import { fetchOvhLyrics } from "@/lib/lyrics/lyrics-ovh";
import { fetchNeteaseLyrics } from "@/lib/lyrics/netease";
import type { LyricsFetchParams, LyricsProvider, LyricsSource } from "@/lib/lyrics/types";
import type { LyricLine } from "@/lib/lyrics/lrc";
import type { SpotifyPlayback } from "@/lib/spotify/types";

const LYRICS_PROVIDERS: LyricsProvider[] = [
  { name: "netease", fetch: fetchNeteaseLyrics },
  { name: "kugou", fetch: fetchKugouLyrics },
  { name: "lrclib", fetch: fetchLrclibLyrics },
  { name: "lyrics.ovh", fetch: fetchOvhLyrics },
];

export const LYRICS_SOURCES = LYRICS_PROVIDERS.map((provider) => provider.name);

export type LyricsFetchResult = {
  lines: LyricLine[];
  source: LyricsSource | null;
};

function getProvider(source: LyricsSource): LyricsProvider {
  const provider = LYRICS_PROVIDERS.find((entry) => entry.name === source);
  if (!provider) {
    throw new Error(`Unknown lyrics source: ${source}`);
  }
  return provider;
}

export async function fetchLyricsFromSource(
  params: LyricsFetchParams,
  source: LyricsSource,
): Promise<LyricLine[]> {
  try {
    const lines = await getProvider(source).fetch(params);
    if (lines.length === 0) return [];
    return withLyricsMetaLine(lines, params, source);
  } catch (error) {
    console.warn(`Lyrics provider ${source} failed`, error);
    return [];
  }
}

export async function fetchLyrics(
  params: LyricsFetchParams,
): Promise<LyricLine[]> {
  const result = await fetchLyricsWithSource(params);
  return result.lines;
}

export async function fetchLyricsWithSource(
  params: LyricsFetchParams,
): Promise<LyricsFetchResult> {
  for (const provider of LYRICS_PROVIDERS) {
    try {
      const lines = await provider.fetch(params);
      if (lines.length > 0) {
        return {
          lines: withLyricsMetaLine(lines, params, provider.name),
          source: provider.name,
        };
      }
    } catch (error) {
      console.warn(`Lyrics provider ${provider.name} failed`, error);
    }
  }

  return { lines: [], source: null };
}

export function lyricsParamsFromPlayback(
  playback: SpotifyPlayback,
): LyricsFetchParams {
  return {
    trackName: playback.track.title,
    artistName: playback.track.artist,
    albumName: playback.track.album,
    durationSeconds: playback.track.durationMs / 1000,
  };
}
