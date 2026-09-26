import { useColorScheme as useSystemColorScheme } from 'react-native';

import { useThemeStore } from '@/stores/theme-store';

export function useColorScheme() {
  const systemScheme = useSystemColorScheme();
  const themeMode = useThemeStore((s) => s.themeMode);

  if (themeMode === 'light') return 'light';
  if (themeMode === 'dark') return 'dark';
  return systemScheme;
}
