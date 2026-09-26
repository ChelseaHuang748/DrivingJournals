import { parseLrc, type LyricLine } from "@/lib/lyrics/lrc";
import { linesFromPlainText } from "@/lib/lyrics/plain-text";
import type { LyricsFetchParams } from "@/lib/lyrics/types";

type LrclibResponse = {
  syncedLyrics?: string | null;
  plainLyrics?: string | null;
};

type LrclibSearchResult = {
  syncedLyrics?: string | null;
  plainLyrics?: string | null;
  trackName?: string;
  artistName?: string;
  duration?: number;
};

function linesFromResponse(data: LrclibResponse): LyricLine[] {
  if (data.syncedLyrics) {
    return parseLrc(data.syncedLyrics);
  }

  if (data.plainLyrics) {
    return linesFromPlainText(data.plainLyrics);
  }

  return [];
}

function buildSearchParams(params: LyricsFetchParams): URLSearchParams {
  const search = new URLSearchParams({
    track_name: params.trackName,
    artist_name: params.artistName,
  });

  if (params.albumName?.trim()) {
    search.set("album_name", params.albumName.trim());
  }

  if (params.durationSeconds != null && params.durationSeconds > 0) {
    search.set("duration", String(Math.round(params.durationSeconds)));
  }

  return search;
}

async function fetchLyricsFromGet(
  params: LyricsFetchParams,
): Promise<LyricLine[]> {
  const response = await fetch(
    `https://lrclib.net/api/get?${buildSearchParams(params).toString()}`,
  );

  if (response.status === 404) {
    return [];
  }

  if (!response.ok) {
    throw new Error(`LRCLIB request failed (${response.status}).`);
  }

  const data = (await response.json()) as LrclibResponse;
  return linesFromResponse(data);
}

async function fetchLyricsFromSearch(
  params: LyricsFetchParams,
): Promise<LyricLine[]> {
  const response = await fetch(
    `https://lrclib.net/api/search?${buildSearchParams(params).toString()}`,
  );

  if (!response.ok) {
    return [];
  }

  const results = (await response.json()) as LrclibSearchResult[];
  if (!Array.isArray(results) || results.length === 0) {
    return [];
  }

  const durationSeconds = params.durationSeconds;
  const best =
    results.find(
      (item) =>
        item.syncedLyrics &&
        durationSeconds != null &&
        item.duration != null &&
        Math.abs(item.duration - durationSeconds) <= 2,
    ) ??
    results.find((item) => item.syncedLyrics) ??
    results[0];

  return linesFromResponse(best);
}

export async function fetchLrclibLyrics(
  params: LyricsFetchParams,
): Promise<LyricLine[]> {
  const direct = await fetchLyricsFromGet(params);
  if (direct.length > 0) {
    return direct;
  }

  return fetchLyricsFromSearch(params);
}
