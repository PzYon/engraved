export function runWhenIdle(callback: () => void): void {
  if (window.requestIdleCallback) {
    window.requestIdleCallback(callback, { timeout: 10_000 });
  } else {
    // Safari does not know requestIdleCallback.
    window.setTimeout(callback, 3_000);
  }
}
