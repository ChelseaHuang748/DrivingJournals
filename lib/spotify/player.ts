import type {
  SpotifyPlayback,
  SpotifyPlaybackModes,
  SpotifyRepeatMode,
  SpotifyTrack,
} from "@/lib/spotify/types";

type SpotifyApiTrack = {
  id: string;
  name: string;
  duration_ms: number;
  artists: { name: string }[];
  album: {
    name: string;
    images: { url: string }[];
  };
};

type SpotifyCurrentlyPlayingResponse = {
  is_playing: boolean;
  progress_ms: number;
  item: SpotifyApiTrack | null;
};

function mapTrack(item: SpotifyApiTrack): SpotifyTrack {
  return {
    id: item.id,
    title: item.name,
    artist: item.artists.map((a) => a.name).join(", "),
    album: item.album.name,
    durationMs: item.duration_ms,
    artworkUrl: item.album.images[0]?.url ?? null,
  };
}

function mapPlaybackResponse(
  data: SpotifyCurrentlyPlayingResponse,
): SpotifyPlayback | null {
  if (!data.item) {
    return null;
  }

  return {
    track: mapTrack(data.item),
    progressMs: data.progress_ms ?? 0,
    isPlaying: data.is_playing,
  };
}

type SpotifyPlayerResponse = SpotifyCurrentlyPlayingResponse & {
  shuffle_state?: boolean;
  repeat_state?: SpotifyRepeatMode;
};

async function fetchPlayerEndpoint(
  accessToken: string,
  url: string,
  label: string,
): Promise<SpotifyPlayback | null> {
  const response = await fetch(url, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (response.status === 204 || response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error(`Spotify ${label} failed (${response.status}).`);
  }

  const data = (await response.json()) as SpotifyCurrentlyPlayingResponse;
  return mapPlaybackResponse(data);
}

export async function fetchCurrentlyPlaying(
  accessToken: string,
): Promise<SpotifyPlayback | null> {
  return fetchPlayerEndpoint(
    accessToken,
    "https://api.spotify.com/v1/me/player/currently-playing",
    "currently-playing",
  );
}

/** Falls back to /me/player so paused tracks stay available after polling gaps. */
export async function fetchPlaybackState(
  accessToken: string,
): Promise<SpotifyPlayback | null> {
  const currentlyPlaying = await fetchCurrentlyPlaying(accessToken);
  if (currentlyPlaying) {
    return currentlyPlaying;
  }

  return fetchPlayerEndpoint(
    accessToken,
    "https://api.spotify.com/v1/me/player",
    "player",
  );
}

export async function fetchPlayerModes(
  accessToken: string,
): Promise<SpotifyPlaybackModes | null> {
  const response = await fetch("https://api.spotify.com/v1/me/player", {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (response.status === 204 || response.status === 404) {
    return null;
  }

  if (!response.ok) {
    throw new Error(`Spotify player failed (${response.status}).`);
  }

  const data = (await response.json()) as SpotifyPlayerResponse;

  return {
    shuffle: data.shuffle_state ?? false,
    repeat: data.repeat_state ?? "off",
  };
}

async function putPlayerToggle(
  accessToken: string,
  path: "shuffle" | "repeat",
  state: boolean | SpotifyRepeatMode,
): Promise<void> {
  const response = await fetch(
    `https://api.spotify.com/v1/me/player/${path}?state=${state}`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );

  if (response.status === 204 || response.status === 202) {
    return;
  }

  if (!response.ok) {
    throw new Error(`Spotify ${path} failed (${response.status}).`);
  }
}

export async function setShuffleState(
  accessToken: string,
  shuffle: boolean,
): Promise<void> {
  await putPlayerToggle(accessToken, "shuffle", shuffle);
}

export async function setRepeatState(
  accessToken: string,
  repeat: "off" | "track",
): Promise<void> {
  await putPlayerToggle(accessToken, "repeat", repeat);
}

async function postPlayerCommand(
  accessToken: string,
  command: "next" | "previous",
): Promise<void> {
  const response = await fetch(
    `https://api.spotify.com/v1/me/player/${command}`,
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );

  if (response.status === 204 || response.status === 202) {
    return;
  }

  if (!response.ok) {
    throw new Error(`Spotify skip failed (${response.status}).`);
  }
}

export async function skipToNext(accessToken: string): Promise<void> {
  await postPlayerCommand(accessToken, "next");
}

export async function skipToPrevious(accessToken: string): Promise<void> {
  await postPlayerCommand(accessToken, "previous");
}

async function putPlayerCommand(
  accessToken: string,
  path: "play" | "pause",
): Promise<void> {
  const response = await fetch(
    `https://api.spotify.com/v1/me/player/${path}`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );

  if (response.status === 204 || response.status === 202) {
    return;
  }

  if (!response.ok) {
    throw new Error(`Spotify ${path} failed (${response.status}).`);
  }
}

export async function pausePlayback(accessToken: string): Promise<void> {
  await putPlayerCommand(accessToken, "pause");
}

export async function resumePlayback(accessToken: string): Promise<void> {
  await putPlayerCommand(accessToken, "play");
}

export async function seekPlayback(
  accessToken: string,
  positionMs: number,
): Promise<void> {
  const response = await fetch(
    `https://api.spotify.com/v1/me/player/seek?position_ms=${Math.max(0, Math.round(positionMs))}`,
    {
      method: "PUT",
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  );

  if (response.status === 204 || response.status === 202) {
    return;
  }

  if (!response.ok) {
    throw new Error(`Spotify seek failed (${response.status}).`);
  }
}
