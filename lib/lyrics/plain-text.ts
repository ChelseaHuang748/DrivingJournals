import type { LyricLine } from "@/lib/lyrics/lrc";

const PLAIN_LINE_INTERVAL_SECONDS = 5;

export function linesFromPlainText(text: string): LyricLine[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line, index) => ({
      time: index * PLAIN_LINE_INTERVAL_SECONDS,
      text: line,
    }));
}
