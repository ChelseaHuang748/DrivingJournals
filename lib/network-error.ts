export function isCancelledError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /cancelled|canceled|aborted/i.test(message);
}

export function isKeychainUnavailableError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /KeyChainException|User interaction is not allowed|keychain/i.test(
    message,
  );
}

export function isTransientNetworkError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error);
  return /network connection was lost|network request failed|failed to fetch|timed out|timeout|internet connection appears to be offline|not connected to internet|NSURLErrorDomain/i.test(
    message,
  );
}

export function shouldIgnoreNowPlayingError(error: unknown): boolean {
  return (
    isCancelledError(error) ||
    isKeychainUnavailableError(error) ||
    isTransientNetworkError(error)
  );
}
