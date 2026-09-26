import { linesFromPlainText } from "@/lib/lyrics/plain-text";
import type { LyricsFetchParams } from "@/lib/lyrics/types";
import type { LyricLine } from "@/lib/lyrics/lrc";

type LyricsOvhResponse = {
  lyrics?: string;
};

export async function fetchOvhLyrics(
  params: LyricsFetchParams,
): Promise<LyricLine[]> {
  const artist = encodeURIComponent(params.artistName.trim());
  const title = encodeURIComponent(params.trackName.trim());
  if (!artist || !title) {
    return [];
  }

  const response = await fetch(`https://api.lyrics.ovh/v1/${artist}/${title}`);

  if (response.status === 404) {
    return [];
  }

  if (!response.ok) {
    return [];
  }

  const data = (await response.json()) as LyricsOvhResponse;
  if (!data.lyrics?.trim()) {
    return [];
  }

  return linesFromPlainText(data.lyrics);
}
