/**
 * @fileoverview
 * @summary The I/O of `@webkrnl/network`: `fetch`, timers, the online state of the browser and the URL of the page.
 * @description Every effect outside the process is in this file (conventions, C-09).
 * A function that starts something returns the function that stops it.
 * @author MathAid
 */

/**
 * @summary The global `fetch`, called late, so a test can replace it.
 * @param {RequestInfo | URL} input The resource.
 * @param {RequestInit} [init] The options.
 * @returns {Promise<Response>} The response.
 * @internal
 */
export function defaultFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  return globalThis.fetch(input, init);
}

/**
 * @summary Calls a function once after a delay.
 * @param {number} ms The delay, in milliseconds.
 * @param {() => void} run The function.
 * @returns {() => void} Cancels the call.
 * @internal
 */
export function after(ms: number, run: () => void): () => void {
  const timer = setTimeout(run, ms);
  return () => clearTimeout(timer);
}

/**
 * @summary Waits for a delay. The signal cancels the wait.
 * @param {number} ms The delay, in milliseconds.
 * @param {AbortSignal} signal Cancels the wait, and rejects with its reason.
 * @returns {Promise<void>} Resolves after the delay.
 * @internal
 */
export function sleep(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) return reject(signal.reason);
    const timer = setTimeout(() => {
      signal.removeEventListener('abort', onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal.reason);
    };
    signal.addEventListener('abort', onAbort, { once: true });
  });
}

/**
 * @summary Tells whether the browser is online. Outside a browser, `true`.
 * @returns {boolean} `false` only when `navigator.onLine` is `false`.
 * @internal
 */
export function browserOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}

/**
 * @summary Calls a listener on the `online` and `offline` events of the window.
 * @param {() => void} listener The listener.
 * @returns {() => void} Stops listening. Outside a browser it listens to nothing.
 * @internal
 */
export function watchBrowserOnline(listener: () => void): () => void {
  if (typeof window === 'undefined' || typeof window.addEventListener !== 'function')
    return () => {};
  window.addEventListener('online', listener);
  window.addEventListener('offline', listener);
  return () => {
    window.removeEventListener('online', listener);
    window.removeEventListener('offline', listener);
  };
}

/**
 * @summary The URL of the page, or `undefined` outside a page.
 * @returns {string | undefined} `location.href`, if it is not empty.
 * @internal
 */
export function pageHref(): string | undefined {
  return (typeof location !== 'undefined' && location.href) || undefined;
}
