import * as AuthSession from "expo-auth-session";
import AsyncStorage from "@react-native-async-storage/async-storage";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

import { isKeychainUnavailableError } from "@/lib/network-error";
import {
  SPOTIFY_CLIENT_ID,
  SPOTIFY_DISCOVERY,
  SPOTIFY_REDIRECT_URI,
} from "@/lib/spotify/config";
import type { SpotifyTokens } from "@/lib/spotify/types";

const ACCESS_TOKEN_KEY = "spotify_access_token";
const REFRESH_TOKEN_KEY = "spotify_refresh_token";
const EXPIRES_AT_KEY = "spotify_expires_at";

const SECURE_STORE_OPTIONS: SecureStore.SecureStoreOptions = {
  keychainAccessible: SecureStore.AFTER_FIRST_UNLOCK,
};

let cachedTokens: SpotifyTokens | null = null;

async function setItem(key: string, value: string): Promise<void> {
  if (Platform.OS === "web") {
    await AsyncStorage.setItem(key, value);
    return;
  }
  await SecureStore.setItemAsync(key, value, SECURE_STORE_OPTIONS);
}

async function getItem(key: string): Promise<string | null> {
  if (Platform.OS === "web") {
    return AsyncStorage.getItem(key);
  }
  return SecureStore.getItemAsync(key);
}

async function deleteItem(key: string): Promise<void> {
  if (Platform.OS === "web") {
    await AsyncStorage.removeItem(key);
    return;
  }
  await SecureStore.deleteItemAsync(key);
}

function parseStoredTokens(
  accessToken: string | null,
  refreshToken: string | null,
  expiresAtRaw: string | null,
): SpotifyTokens | null {
  if (!accessToken || !refreshToken || !expiresAtRaw) {
    return null;
  }

  return {
    accessToken,
    refreshToken,
    expiresAt: Number(expiresAtRaw),
  };
}

export async function getStoredTokens(): Promise<SpotifyTokens | null> {
  try {
    const accessToken = await getItem(ACCESS_TOKEN_KEY);
    const refreshToken = await getItem(REFRESH_TOKEN_KEY);
    const expiresAtRaw = await getItem(EXPIRES_AT_KEY);
    const tokens = parseStoredTokens(accessToken, refreshToken, expiresAtRaw);

    if (tokens) {
      cachedTokens = tokens;
    }

    return tokens;
  } catch (error) {
    if (isKeychainUnavailableError(error) && cachedTokens) {
      return cachedTokens;
    }
    throw error;
  }
}

export async function saveTokens(tokens: SpotifyTokens): Promise<void> {
  cachedTokens = tokens;
  await setItem(ACCESS_TOKEN_KEY, tokens.accessToken);
  await setItem(REFRESH_TOKEN_KEY, tokens.refreshToken);
  await setItem(EXPIRES_AT_KEY, String(tokens.expiresAt));
}

export async function clearStoredTokens(): Promise<void> {
  cachedTokens = null;
  await deleteItem(ACCESS_TOKEN_KEY);
  await deleteItem(REFRESH_TOKEN_KEY);
  await deleteItem(EXPIRES_AT_KEY);
}

export async function exchangeCodeForTokens(
  code: string,
  codeVerifier: string,
): Promise<SpotifyTokens> {
  const response = await AuthSession.exchangeCodeAsync(
    {
      clientId: SPOTIFY_CLIENT_ID,
      code,
      redirectUri: SPOTIFY_REDIRECT_URI,
      extraParams: {
        code_verifier: codeVerifier,
      },
    },
    SPOTIFY_DISCOVERY,
  );

  if (!response.accessToken || !response.refreshToken) {
    throw new Error("Spotify did not return access or refresh token.");
  }

  const expiresAt = Date.now() + (response.expiresIn ?? 3600) * 1000 - 60_000;

  return {
    accessToken: response.accessToken,
    refreshToken: response.refreshToken,
    expiresAt,
  };
}

export async function refreshAccessToken(
  refreshToken: string,
): Promise<SpotifyTokens> {
  const body = new URLSearchParams({
    grant_type: "refresh_token",
    refresh_token: refreshToken,
    client_id: SPOTIFY_CLIENT_ID,
  });

  const response = await fetch(SPOTIFY_DISCOVERY.tokenEndpoint, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: body.toString(),
  });

  if (!response.ok) {
    throw new Error(`Spotify token refresh failed (${response.status}).`);
  }

  const data = (await response.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in: number;
  };

  const expiresAt = Date.now() + data.expires_in * 1000 - 60_000;

  return {
    accessToken: data.access_token,
    refreshToken: data.refresh_token ?? refreshToken,
    expiresAt,
  };
}

export async function getValidAccessToken(): Promise<string | null> {
  if (cachedTokens && Date.now() < cachedTokens.expiresAt) {
    return cachedTokens.accessToken;
  }

  let stored: SpotifyTokens | null;
  try {
    stored = await getStoredTokens();
  } catch (error) {
    if (isKeychainUnavailableError(error) && cachedTokens) {
      return cachedTokens.accessToken;
    }
    return null;
  }

  if (!stored) return null;

  if (Date.now() < stored.expiresAt) {
    return stored.accessToken;
  }

  try {
    const refreshed = await refreshAccessToken(stored.refreshToken);
    await saveTokens(refreshed);
    return refreshed.accessToken;
  } catch {
    await clearStoredTokens();
    return null;
  }
}

export async function isSpotifyAuthorized(): Promise<boolean> {
  try {
    const token = await getValidAccessToken();
    return token != null;
  } catch {
    return cachedTokens != null;
  }
}
