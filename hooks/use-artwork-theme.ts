import { useEffect, useState } from "react";
import { getColors } from "react-native-image-colors";

import {
  buildArtworkTheme,
  DEFAULT_ARTWORK_THEME,
  type ArtworkTheme,
} from "@/lib/artwork-theme";

export function useArtworkTheme(artworkUrl: string | null | undefined): ArtworkTheme {
  const [theme, setTheme] = useState<ArtworkTheme>(DEFAULT_ARTWORK_THEME);

  useEffect(() => {
    if (!artworkUrl) {
      setTheme(DEFAULT_ARTWORK_THEME);
      return;
    }

    let cancelled = false;

    getColors(artworkUrl, {
      fallback: "#282828",
      cache: true,
      key: artworkUrl,
    })
      .then((result) => {
        if (!cancelled) {
          setTheme(buildArtworkTheme(result));
        }
      })
      .catch(() => {
        if (!cancelled) {
          setTheme(DEFAULT_ARTWORK_THEME);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [artworkUrl]);

  return theme;
}
