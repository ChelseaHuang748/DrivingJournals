export function normalizeLyricsText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export type MatchCandidate = {
  title: string;
  artist: string;
  durationSeconds?: number;
};

export function scoreLyricsMatch(
  params: {
    trackName: string;
    artistName: string;
    durationSeconds?: number;
  },
  candidate: MatchCandidate,
): number {
  const targetTitle = normalizeLyricsText(params.trackName);
  const targetArtist = normalizeLyricsText(params.artistName);
  const candidateTitle = normalizeLyricsText(candidate.title);
  const candidateArtist = normalizeLyricsText(candidate.artist);

  if (!targetTitle || !candidateTitle) return 0;

  let score = 0;

  if (candidateTitle === targetTitle) score += 80;
  else if (
    candidateTitle.includes(targetTitle) ||
    targetTitle.includes(candidateTitle)
  ) {
    score += 45;
  }

  if (targetArtist && candidateArtist) {
    if (candidateArtist === targetArtist) score += 50;
    else if (
      candidateArtist.includes(targetArtist) ||
      targetArtist.includes(candidateArtist)
    ) {
      score += 25;
    }
  }

  if (
    params.durationSeconds != null &&
    params.durationSeconds > 0 &&
    candidate.durationSeconds != null &&
    candidate.durationSeconds > 0
  ) {
    const delta = Math.abs(candidate.durationSeconds - params.durationSeconds);
    if (delta <= 2) score += 40;
    else if (delta <= 5) score += 20;
    else if (delta <= 10) score += 5;
  }

  return score;
}

export function pickBestMatch<T>(
  items: T[],
  params: {
    trackName: string;
    artistName: string;
    durationSeconds?: number;
  },
  toCandidate: (item: T) => MatchCandidate,
  minScore = 40,
): T | null {
  let best: T | null = null;
  let bestScore = minScore - 1;

  for (const item of items) {
    const score = scoreLyricsMatch(params, toCandidate(item));
    if (score > bestScore) {
      bestScore = score;
      best = item;
    }
  }

  return bestScore >= minScore ? best : null;
}
