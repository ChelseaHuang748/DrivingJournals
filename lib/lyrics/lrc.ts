export type LyricLine = {
  time: number;
  text: string;
  /** Song title / artist / source line injected at fetch time. */
  isMeta?: boolean;
};

export function parseLrc(lrc: string): LyricLine[] {
  const lines: LyricLine[] = [];

  for (const rawLine of lrc.split(/\r?\n/)) {
    const trimmed = rawLine.trim();
    if (!trimmed) continue;

    const timeMatches = [...trimmed.matchAll(/\[(\d+):(\d+(?:\.\d+)?)\]/g)];
    if (timeMatches.length === 0) continue;

    const text = trimmed.replace(/\[\d+:\d+(?:\.\d+)?\]/g, "").trim();
    if (!text) continue;

    for (const match of timeMatches) {
      const minutes = Number(match[1]);
      const seconds = Number(match[2]);
      lines.push({
        time: minutes * 60 + seconds,
        text,
      });
    }
  }

  lines.sort((a, b) => a.time - b.time);
  return lines;
}

export function findActiveLineIndex(
  lines: LyricLine[],
  elapsedSeconds: number,
): number {
  if (lines.length === 0) return 0;

  const metaIndex = lines.findIndex((line) => line.isMeta);
  const firstLyricIndex = lines.findIndex((line) => !line.isMeta);
  const firstLyricTime =
    firstLyricIndex >= 0 ? lines[firstLyricIndex].time : Infinity;

  const showMeta =
    metaIndex >= 0 &&
    (elapsedSeconds < firstLyricTime ||
      (firstLyricTime === 0 && elapsedSeconds < 1));

  if (showMeta) {
    return metaIndex;
  }

  let index = metaIndex >= 0 ? metaIndex : 0;
  for (let i = 0; i < lines.length; i += 1) {
    if (lines[i].isMeta) continue;
    if (lines[i].time <= elapsedSeconds) {
      index = i;
    } else {
      break;
    }
  }

  return index;
}
