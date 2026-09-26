import * as AuthSession from "expo-auth-session";
import * as WebBrowser from "expo-web-browser";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

import {
  isSpotifyConfigured,
  SPOTIFY_CLIENT_ID,
  SPOTIFY_DISCOVERY,
  SPOTIFY_REDIRECT_URI,
  SPOTIFY_SCOPES,
} from "@/lib/spotify/config";
import {
  clearStoredTokens,
  exchangeCodeForTokens,
  isSpotifyAuthorized,
  saveTokens,
} from "@/lib/spotify/auth";

WebBrowser.maybeCompleteAuthSession();

type SpotifyAuthContextValue = {
  isAuthorized: boolean;
  isConnecting: boolean;
  error: string | null;
  connectSpotify: () => Promise<void>;
  disconnectSpotify: () => Promise<void>;
  refreshAuthorization: () => Promise<boolean>;
};

const SpotifyAuthContext = createContext<SpotifyAuthContextValue | null>(null);

export function SpotifyAuthProvider({ children }: { children: ReactNode }) {
  const [isAuthorized, setIsAuthorized] = useState(false);
  const [isConnecting, setIsConnecting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [request, response, promptAsync] = AuthSession.useAuthRequest(
    {
      clientId: SPOTIFY_CLIENT_ID,
      scopes: [...SPOTIFY_SCOPES],
      redirectUri: SPOTIFY_REDIRECT_URI,
      usePKCE: true,
    },
    SPOTIFY_DISCOVERY,
  );

  const refreshAuthorization = useCallback(async () => {
    try {
      const authorized = await isSpotifyAuthorized();
      setIsAuthorized(authorized);
      return authorized;
    } catch {
      return isAuthorized;
    }
  }, [isAuthorized]);

  useEffect(() => {
    refreshAuthorization();
  }, [refreshAuthorization]);

  useEffect(() => {
    if (isAuthorized) {
      setError(null);
    }
  }, [isAuthorized]);

  useEffect(() => {
    if (response?.type !== "success" || !request?.codeVerifier) {
      if (response?.type === "error") {
        setError(response.error?.message ?? "Spotify authorization failed.");
        setIsConnecting(false);
      }
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        const tokens = await exchangeCodeForTokens(
          response.params.code,
          request.codeVerifier!,
        );
        await saveTokens(tokens);
        if (cancelled) return;
        setIsAuthorized(true);
        setError(null);
      } catch (authError) {
        if (!cancelled) {
          setError(
            authError instanceof Error
              ? authError.message
              : "Spotify authorization failed.",
          );
        }
      } finally {
        if (!cancelled) {
          setIsConnecting(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [response, request]);

  const connectSpotify = useCallback(async () => {
    setError(null);

    if (!isSpotifyConfigured()) {
      setError("Set EXPO_PUBLIC_SPOTIFY_CLIENT_ID in your .env file.");
      return;
    }

    if (!request) {
      setError("Spotify auth is not ready yet. Try again in a moment.");
      return;
    }

    setIsConnecting(true);
    const result = await promptAsync();
    if (result.type === "cancel" || result.type === "dismiss") {
      setIsConnecting(false);
    }
  }, [promptAsync, request]);

  const disconnectSpotify = useCallback(async () => {
    await clearStoredTokens();
    setIsAuthorized(false);
    setError(null);
  }, []);

  const value = useMemo(
    () => ({
      isAuthorized,
      isConnecting,
      error,
      connectSpotify,
      disconnectSpotify,
      refreshAuthorization,
    }),
    [
      isAuthorized,
      isConnecting,
      error,
      connectSpotify,
      disconnectSpotify,
      refreshAuthorization,
    ],
  );

  return (
    <SpotifyAuthContext.Provider value={value}>
      {children}
    </SpotifyAuthContext.Provider>
  );
}

export function useSpotifyAuth(): SpotifyAuthContextValue {
  const context = useContext(SpotifyAuthContext);
  if (!context) {
    throw new Error("useSpotifyAuth must be used within SpotifyAuthProvider");
  }
  return context;
}
