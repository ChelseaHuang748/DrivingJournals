import { create } from "zustand";
import type { BlurTint } from "expo-blur";

export type TabBarThemeOverride = {
  activeTintColor: string;
  inactiveTintColor: string;
  blurTint?: BlurTint;
  /** 设为纯色时跳过磨砂；设为 transparent 则完全透明 */
  backgroundColor?: string;
};

type TabBarThemeState = {
  override: TabBarThemeOverride | null;
  setOverride: (override: TabBarThemeOverride) => void;
  clearOverride: () => void;
};

export const useTabBarThemeStore = create<TabBarThemeState>((set) => ({
  override: null,
  setOverride: (override) => set({ override }),
  clearOverride: () => set({ override: null }),
}));
