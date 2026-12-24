/**
 * @fileoverview
 * @summary The I/O of `@webkrnl/transport`: `fetch`, the online state of the browser and the URL of the page.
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
