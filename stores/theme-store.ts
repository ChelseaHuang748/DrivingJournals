import { create } from 'zustand';

import {
  getAppSettings,
  updateAppSettings,
  type ThemeMode,
} from '@/lib/settings';

type ThemeState = {
  themeMode: ThemeMode;
  hydrate: () => Promise<void>;
  setThemeMode: (mode: ThemeMode) => Promise<void>;
};

export const useThemeStore = create<ThemeState>((set) => ({
  themeMode: 'system',

  hydrate: async () => {
    const settings = await getAppSettings();
    set({ themeMode: settings.themeMode });
  },

  setThemeMode: async (mode) => {
    const next = await updateAppSettings({ themeMode: mode });
    set({ themeMode: next.themeMode });
  },
}));
