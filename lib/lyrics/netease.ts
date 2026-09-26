import { parseLrc, type LyricLine } from "@/lib/lyrics/lrc";
import { pickBestMatch } from "@/lib/lyrics/match";
import type { LyricsFetchParams } from "@/lib/lyrics/types";

const NETEASE_HEADERS = {
  Referer: "https://music.163.com/",
  "User-Agent":
    "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15",
};

type NeteaseSearchSong = {
  id: number;
  name: string;
  dt?: number;
  ar?: { name: string }[];
};

type NeteaseSearchResponse = {
  result?: {
    songs?: NeteaseSearchSong[];
  };
};

type NeteaseLyricResponse = {
  lrc?: { lyric?: string | null };
};

async function searchNeteaseSong(
  params: LyricsFetchParams,
): Promise<number | null> {
  const keyword = `${params.trackName} ${params.artistName}`.trim();
  const search = new URLSearchParams({
    s: keyword,
    type: "1",
    offset: "0",
    limit: "10",
  });

  const response = await fetch(
    `https://music.163.com/api/cloudsearch/pc?${search.toString()}`,
    { headers: NETEASE_HEADERS },
  );

  if (!response.ok) {
    return null;
  }

  const data = (await response.json()) as NeteaseSearchResponse;
  const songs = data.result?.songs ?? [];
  if (songs.length === 0) {
    return null;
  }

  const best = pickBestMatch(
    songs,
    params,
    (song) => ({
      title: song.name,
      artist: song.ar?.map((artist) => artist.name).join(" ") ?? "",
      durationSeconds:
        song.dt != null && song.dt > 0 ? song.dt / 1000 : undefined,
    }),
    35,
  );

  return best?.id ?? null;
}

async function fetchNeteaseLyricById(songId: number): Promise<LyricLine[]> {
  const search = new URLSearchParams({
    id: String(songId),
    lv: "-1",
    kv: "-1",
    tv: "-1",
  });

  const response = await fetch(
    `https://music.163.com/api/song/lyric/v1?${search.toString()}`,
    { headers: NETEASE_HEADERS },
  );

  if (!response.ok) {
    return [];
  }

  const data = (await response.json()) as NeteaseLyricResponse;
  const lyric = data.lrc?.lyric;
  if (!lyric?.trim()) {
    return [];
  }

  return parseLrc(lyric);
}

export async function fetchNeteaseLyrics(
  params: LyricsFetchParams,
): Promise<LyricLine[]> {
  const songId = await searchNeteaseSong(params);
  if (songId == null) {
    return [];
  }

  return fetchNeteaseLyricById(songId);
}
