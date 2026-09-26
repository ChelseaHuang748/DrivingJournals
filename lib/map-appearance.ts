import { Platform, type ColorSchemeName } from 'react-native';

import { GOOGLE_MAP_DARK_STYLE } from '@/constants/google-map-dark-style';

export function getMapAppearanceProps(colorScheme: ColorSchemeName) {
  const isDark = colorScheme === 'dark';

  return {
    userInterfaceStyle: isDark ? ('dark' as const) : ('light' as const),
    ...(Platform.OS === 'android' && isDark
      ? { customMapStyle: GOOGLE_MAP_DARK_STYLE }
      : {}),
  };
}
