import { create } from "zustand";

import type { LiveRoutePoint } from "@/types/database";

type DrivingState = {
  isRecording: boolean;
  currentJourneyId: number | null;
  route: LiveRoutePoint[];

  startRecording: (journeyId: number, route?: LiveRoutePoint[]) => void;
  stopRecording: () => void;
  resetRoute: () => void;
  setRoute: (route: LiveRoutePoint[]) => void;
  appendRoutePoint: (point: LiveRoutePoint) => void;
  restoreRecording: (journeyId: number, route: LiveRoutePoint[]) => void;
};

export const useDrivingStore = create<DrivingState>((set) => ({
  isRecording: false,
  currentJourneyId: null,
  route: [],

  startRecording: (journeyId, route = []) =>
    set({
      isRecording: true,
      currentJourneyId: journeyId,
      route,
    }),

  stopRecording: () =>
    set({
      isRecording: false,
      currentJourneyId: null,
      route: [],
    }),

  resetRoute: () => set({ route: [] }),

  setRoute: (route) => set({ route }),

  appendRoutePoint: (point) =>
    set((state) => ({ route: [...state.route, point] })),

  restoreRecording: (journeyId: number, route: LiveRoutePoint[]) =>
    set({
      isRecording: true,
      currentJourneyId: journeyId,
      route,
    }),
}));
