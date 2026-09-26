import { findActiveLineIndex, type LyricLine } from "@/lib/lyrics/lrc";
import {
  estimateProgressMs,
  getLyricsElapsedSeconds,
  type PlaybackClock,
} from "@/lib/lyrics/sync";

/** Current lyric line index from playback clock + user lead offset. */
export function computeLyricsActiveIndex(
  lyrics: LyricLine[],
  clock: PlaybackClock | null | undefined,
  lyricsLeadSeconds: number,
): number {
  if (lyrics.length === 0 || !clock) return 0;

  const elapsedSeconds = getLyricsElapsedSeconds(
    estimateProgressMs(clock),
    lyricsLeadSeconds,
  );
  return findActiveLineIndex(lyrics, elapsedSeconds);
}
