import { create } from "zustand";

import {
  DEFAULT_SETTINGS,
  getAppSettings,
  LYRICS_LEAD_MAX_SECONDS,
  LYRICS_LEAD_MIN_SECONDS,
  LYRICS_LEAD_STEP_SECONDS,
  updateAppSettings,
} from "@/lib/settings";

type MusicSettingsState = {
  lyricsLeadSeconds: number;
  hydrated: boolean;
  hydrate: () => Promise<void>;
  adjustLyricsLead: (delta: number) => Promise<void>;
};

export const useMusicSettingsStore = create<MusicSettingsState>((set, get) => ({
  lyricsLeadSeconds: DEFAULT_SETTINGS.lyricsLeadSeconds,
  hydrated: false,
  hydrate: async () => {
    const settings = await getAppSettings();
    set({
      lyricsLeadSeconds: settings.lyricsLeadSeconds,
      hydrated: true,
    });
  },
  adjustLyricsLead: async (delta) => {
    const settings = await getAppSettings();
    const next = clampLyricsLead(settings.lyricsLeadSeconds + delta);
    const updated = await updateAppSettings({ lyricsLeadSeconds: next });
    set({ lyricsLeadSeconds: updated.lyricsLeadSeconds });
  },
}));

function clampLyricsLead(value: number): number {
  const stepped = Math.round(value * 10) / 10;
  return Math.min(
    LYRICS_LEAD_MAX_SECONDS,
    Math.max(LYRICS_LEAD_MIN_SECONDS, stepped),
  );
}
