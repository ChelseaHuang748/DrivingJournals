import { useSafeAreaInsets } from "react-native-safe-area-context";

import {
  TAB_BAR_FLOATING_MARGIN,
  TAB_BAR_HEIGHT,
} from "@/components/glass-tab-bar-background";

export function useTabBarBottomInset(extra = 0) {
  const insets = useSafeAreaInsets();
  return TAB_BAR_HEIGHT + insets.bottom + TAB_BAR_FLOATING_MARGIN + extra;
}
