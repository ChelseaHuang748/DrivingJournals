import type { JourneyListItem } from '@/lib/journeys';
import { formatDateSectionTitle } from '@/lib/format';

function getDateKey(ms: number): string {
  const date = new Date(ms);
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

export type JourneySection = {
  title: string;
  data: JourneyListItem[];
  weather: { tempC: number; icon: string } | null;
};

export function groupJourneysByDate(
  journeys: JourneyListItem[],
): JourneySection[] {
  const groups = new Map<string, JourneyListItem[]>();

  for (const journey of journeys) {
    const key = getDateKey(journey.startedAt);
    const existing = groups.get(key);
    if (existing) {
      existing.push(journey);
    } else {
      groups.set(key, [journey]);
    }
  }

  return [...groups.entries()].map(([, data]) => {
    const weatherItem = data.find(
      (journey) => journey.weatherTempC != null && journey.weatherIcon,
    );

    return {
      title: formatDateSectionTitle(data[0].startedAt),
      data,
      weather: weatherItem
        ? {
            tempC: weatherItem.weatherTempC!,
            icon: weatherItem.weatherIcon!,
          }
        : null,
    };
  });
}
