import type { ImageColorsResult } from "react-native-image-colors";

export type ArtworkTheme = {
  gradientTop: string;
  gradientBottom: string;
  textPrimary: string;
  textSecondary: string;
  textMuted: string;
  controlColor: string;
  controlDisabled: string;
  progressTrack: string;
  buttonBackground: string;
  borderColor: string;
};

const DEFAULT_BASE = "#282828";

export const DEFAULT_ARTWORK_THEME: ArtworkTheme = {
  gradientTop: "#3a3a3a",
  gradientBottom: "#121212",
  textPrimary: "#ffffff",
  textSecondary: "rgba(255, 255, 255, 0.72)",
  textMuted: "rgba(255, 255, 255, 0.45)",
  controlColor: "#ffffff",
  controlDisabled: "rgba(255, 255, 255, 0.28)",
  progressTrack: "rgba(255, 255, 255, 0.25)",
  buttonBackground: "rgba(255, 255, 255, 0.12)",
  borderColor: "rgba(255, 255, 255, 0.12)",
};

type Rgb = { r: number; g: number; b: number };

function clampByte(value: number): number {
  return Math.max(0, Math.min(255, Math.round(value)));
}

function parseHexColor(input: string): Rgb | null {
  const hex = input.replace("#", "").trim();
  if (hex.length === 3) {
    return {
      r: parseInt(hex[0] + hex[0], 16),
      g: parseInt(hex[1] + hex[1], 16),
      b: parseInt(hex[2] + hex[2], 16),
    };
  }
  if (hex.length !== 6) return null;
  return {
    r: parseInt(hex.slice(0, 2), 16),
    g: parseInt(hex.slice(2, 4), 16),
    b: parseInt(hex.slice(4, 6), 16),
  };
}

function rgbToHex({ r, g, b }: Rgb): string {
  return `#${[r, g, b]
    .map((channel) => channel.toString(16).padStart(2, "0"))
    .join("")}`;
}

function relativeLuminance({ r, g, b }: Rgb): number {
  const [rs, gs, bs] = [r, g, b].map((channel) => {
    const normalized = channel / 255;
    return normalized <= 0.03928
      ? normalized / 12.92
      : ((normalized + 0.055) / 1.055) ** 2.4;
  });

  return 0.2126 * rs + 0.7152 * gs + 0.0722 * bs;
}

function colorSaturation({ r, g, b }: Rgb): number {
  const max = Math.max(r, g, b) / 255;
  const min = Math.min(r, g, b) / 255;
  if (max === 0) return 0;
  return (max - min) / max;
}

function mixWithBlack(color: string, amount: number): string {
  const rgb = parseHexColor(color);
  if (!rgb) return DEFAULT_BASE;
  const ratio = Math.max(0, Math.min(1, amount));
  return rgbToHex({
    r: clampByte(rgb.r * ratio),
    g: clampByte(rgb.g * ratio),
    b: clampByte(rgb.b * ratio),
  });
}

function collectPaletteColors(result: ImageColorsResult): string[] {
  if (result.platform === "ios") {
    return [
      result.primary,
      result.secondary,
      result.detail,
      result.background,
    ].filter((color): color is string => Boolean(color));
  }

  return [
    result.darkMuted,
    result.muted,
    result.darkVibrant,
    result.vibrant,
    result.dominant,
    result.average,
    result.lightMuted,
    result.lightVibrant,
  ].filter((color): color is string => Boolean(color));
}

/** Prefer accent colors over large light backgrounds. */
function scorePaletteColor(rgb: Rgb): number {
  const luminance = relativeLuminance(rgb);
  const saturation = colorSaturation(rgb);

  if (luminance > 0.9) return -100;
  if (luminance < 0.04) return -80;

  let score = saturation * 40;

  if (luminance > 0.82 && saturation < 0.12) {
    score -= 60;
  }

  const targetLuminance = 0.34;
  score += 24 - Math.abs(luminance - targetLuminance) * 36;

  if (saturation >= 0.1 && luminance >= 0.12 && luminance <= 0.62) {
    score += 18;
  }

  return score;
}

function pickMostSaturated(candidates: string[]): string | null {
  let best: string | null = null;
  let bestSaturation = -1;

  for (const color of candidates) {
    const rgb = parseHexColor(color);
    if (!rgb) continue;

    const luminance = relativeLuminance(rgb);
    if (luminance > 0.92) continue;

    const saturation = colorSaturation(rgb);
    if (saturation > bestSaturation) {
      bestSaturation = saturation;
      best = color;
    }
  }

  return best;
}

function pickSourceColor(result: ImageColorsResult): string {
  const candidates = collectPaletteColors(result);
  if (candidates.length === 0) return DEFAULT_BASE;

  let bestColor = DEFAULT_BASE;
  let bestScore = Number.NEGATIVE_INFINITY;

  for (const color of candidates) {
    const rgb = parseHexColor(color);
    if (!rgb) continue;

    const score = scorePaletteColor(rgb);
    if (score > bestScore) {
      bestScore = score;
      bestColor = color;
    }
  }

  if (bestScore >= 0) {
    return bestColor;
  }

  return pickMostSaturated(candidates) ?? bestColor;
}

export function colorWithAlpha(color: string, alpha: number): string {
  const rgb = parseHexColor(color);
  if (!rgb) return color;
  const clampedAlpha = Math.max(0, Math.min(1, alpha));
  return `rgba(${rgb.r}, ${rgb.g}, ${rgb.b}, ${clampedAlpha})`;
}

export function buildArtworkTheme(result: ImageColorsResult): ArtworkTheme {
  const source = pickSourceColor(result);

  return {
    gradientTop: mixWithBlack(source, 0.68),
    gradientBottom: mixWithBlack(source, 0.26),
    textPrimary: "#ffffff",
    textSecondary: "rgba(255, 255, 255, 0.72)",
    textMuted: "rgba(255, 255, 255, 0.45)",
    controlColor: "#ffffff",
    controlDisabled: "rgba(255, 255, 255, 0.28)",
    progressTrack: "rgba(255, 255, 255, 0.25)",
    buttonBackground: "rgba(255, 255, 255, 0.12)",
    borderColor: "rgba(255, 255, 255, 0.12)",
  };
}

export function fallbackArtworkTheme(baseColor = DEFAULT_BASE): ArtworkTheme {
  return buildArtworkTheme({
    platform: "android",
    dominant: baseColor,
    average: baseColor,
    vibrant: baseColor,
    darkVibrant: baseColor,
    lightVibrant: baseColor,
    darkMuted: baseColor,
    lightMuted: baseColor,
    muted: baseColor,
  });
}
