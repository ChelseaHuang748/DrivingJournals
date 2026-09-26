export const PLAYBACK_RESUME_HINT =
  "Playback failed. Open Spotify to continue.";

export function formatPlaybackControlError(error: unknown): string {
  if (!(error instanceof Error)) {
    return PLAYBACK_RESUME_HINT;
  }

  if (/ (play|pause|skip|seek|shuffle|repeat) failed \(404\)/i.test(error.message)) {
    return PLAYBACK_RESUME_HINT;
  }

  return error.message;
}
