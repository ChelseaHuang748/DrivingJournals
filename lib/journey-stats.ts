import type { RoutePoint } from '@/types/database';

export type SpeedStats = {
  maxSpeedMs: number | null;
  avgSpeedMs: number | null;
};

export function computeSpeedStats(points: RoutePoint[]): SpeedStats {
  const speeds = points
    .map((p) => p.speed)
    .filter((s): s is number => s != null && s >= 0);

  if (speeds.length === 0) {
    return { maxSpeedMs: null, avgSpeedMs: null };
  }

  return {
    maxSpeedMs: Math.max(...speeds),
    avgSpeedMs: speeds.reduce((sum, s) => sum + s, 0) / speeds.length,
  };
}

export function msToKmh(ms: number): number {
  return ms * 3.6;
}