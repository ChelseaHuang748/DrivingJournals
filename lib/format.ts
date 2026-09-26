import { msToKmh } from '@/lib/journey-stats';

export function formatDateTime(ms: number): string {
  return new Date(ms).toLocaleString();
}

export function formatPlaybackClock(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(totalSec / 60);
  const s = totalSec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export function formatTime(ms: number): string {
  return new Date(ms).toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatRouteRangeTime(ms: number, referenceMs?: number): string {
  const value = new Date(ms);

  if (referenceMs != null) {
    const reference = new Date(referenceMs);
    const sameDay =
      reference.getFullYear() === value.getFullYear() &&
      reference.getMonth() === value.getMonth() &&
      reference.getDate() === value.getDate();

    if (!sameDay) {
      return value.toLocaleString(undefined, {
        month: "short",
        day: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      });
    }
  }

  return formatTime(ms);
}

export function formatDateAndTime(ms: number): string {
  const date = new Date(ms);
  const weekday = date.toLocaleDateString(undefined, { weekday: 'short' });
  const datePart = date.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
  const timePart = date.toLocaleTimeString(undefined, {
    hour: '2-digit',
    minute: '2-digit',
  });
  return `${weekday}, ${datePart} ${timePart}`;
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export function formatDateSectionTitle(ms: number): string {
  const date = new Date(ms);
  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);

  if (isSameDay(date, today)) return 'Today';
  if (isSameDay(date, yesterday)) return 'Yesterday';

  return date.toLocaleDateString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function formatDuration(startedAt: number, endedAt: number | null): string {
  if (!endedAt) return '—';
  const sec = Math.floor((endedAt - startedAt) / 1000);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m ${s}s`;
  return `${s}s`;
}

export function formatDistance(m: number | null): string {
  if (m == null) return '—';
  if (m >= 1000) return `${(m / 1000).toFixed(2)} km`;
  return `${Math.round(m)} m`;
}

export function formatSpeedKmh(speedMs: number | null): string {
  if (speedMs == null) return '—';
  return `${Math.round(msToKmh(speedMs))} km/h`;
}