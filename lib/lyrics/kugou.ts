import { parseLrc, type LyricLine } from "@/lib/lyrics/lrc";
import { pickBestMatch } from "@/lib/lyrics/match";
import type { LyricsFetchParams } from "@/lib/lyrics/types";

type KugouSearchSong = {
  hash: string;
  album_audio_id: number | string;
  songname: string;
  singername: string;
  duration?: number;
};

type KugouSearchResponse = {
  data?: {
    info?: KugouSearchSong[];
  };
};

type KugouLyricCandidate = {
  id: string | number;
  accesskey: string;
};

type KugouLyricSearchResponse = {
  candidates?: KugouLyricCandidate[];
};

type KugouLyricDownloadResponse = {
  content?: string;
};

function decodeBase64Utf8(base64: string): string {
  const binary = globalThis.atob(base64);
  const bytes = Uint8Array.from(binary, (char) => char.charCodeAt(0));
  return new TextDecoder("utf-8").decode(bytes);
}

async function searchKugouSong(
  params: LyricsFetchParams,
): Promise<KugouSearchSong | null> {
  const keyword = `${params.trackName} ${params.artistName}`.trim();
  const search = new URLSearchParams({
    format: "json",
    keyword,
    pagesize: "10",
    page: "1",
    showtype: "1",
  });

  const response = await fetch(
    `https://mobileservice.kugou.com/api/v3/search/song?${search.toString()}`,
  );

  if (!response.ok) {
    return null;
  }

  const data = (await response.json()) as KugouSearchResponse;
  const songs = data.data?.info ?? [];
  if (songs.length === 0) {
    return null;
  }

  return pickBestMatch(
    songs,
    params,
    (song) => ({
      title: song.songname,
      artist: song.singername,
      durationSeconds: song.duration,
    }),
    35,
  );
}

async function fetchKugouLyricForSong(
  params: LyricsFetchParams,
  song: KugouSearchSong,
): Promise<LyricLine[]> {
  const durationMs =
    params.durationSeconds != null && params.durationSeconds > 0
      ? Math.round(params.durationSeconds * 1000)
      : song.duration != null && song.duration > 0
        ? Math.round(song.duration * 1000)
        : 0;

  const lyricSearch = new URLSearchParams({
    ver: "1",
    man: "yes",
    client: "pc",
    keyword: params.trackName,
    duration: String(durationMs),
    hash: song.hash,
    album_audio_id: String(song.album_audio_id),
  });

  const searchResponse = await fetch(
    `https://krcs.kugou.com/search?${lyricSearch.toString()}`,
  );

  if (!searchResponse.ok) {
    return [];
  }

  const searchData = (await searchResponse.json()) as KugouLyricSearchResponse;
  const candidate = searchData.candidates?.[0];
  if (!candidate?.id || !candidate.accesskey) {
    return [];
  }

  const downloadSearch = new URLSearchParams({
    ver: "1",
    client: "pc",
    id: String(candidate.id),
    accesskey: candidate.accesskey,
    fmt: "lrc",
    charset: "utf8",
  });

  const downloadResponse = await fetch(
    `https://lyrics.kugou.com/download?${downloadSearch.toString()}`,
  );

  if (!downloadResponse.ok) {
    return [];
  }

  const downloadData =
    (await downloadResponse.json()) as KugouLyricDownloadResponse;
  if (!downloadData.content) {
    return [];
  }

  const lyricText = decodeBase64Utf8(downloadData.content).trim();
  if (!lyricText) {
    return [];
  }

  return parseLrc(lyricText);
}

export async function fetchKugouLyrics(
  params: LyricsFetchParams,
): Promise<LyricLine[]> {
  const song = await searchKugouSong(params);
  if (!song) {
    return [];
  }

  return fetchKugouLyricForSong(params, song);
}
