export type SpotifyRepeatMode = "off" | "track" | "context";

export type SpotifyPlaybackModes = {
  shuffle: boolean;
  repeat: SpotifyRepeatMode;
};

export type SpotifyTrack = {
  id: string;
  title: string;
  artist: string;
  album: string;
  durationMs: number;
  artworkUrl: string | null;
};

export type SpotifyPlayback = {
  track: SpotifyTrack;
  progressMs: number;
  isPlaying: boolean;
};

export type SpotifyTokens = {
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
};
