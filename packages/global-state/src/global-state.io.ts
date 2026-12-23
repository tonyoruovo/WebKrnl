/**
 * @fileoverview
 * @summary The I/O of `@webkrnl/global-state`: the browser environment, Web Locks, channels, page events and storage.
 * @description Every effect outside the process is in this file (conventions, C-09).
 * A function that starts something returns the function that stops it.
 * @author MathAid
 */

import { DOM_EVENT } from './global-state.const';
import type { IEnvironmentSource, ITabLocks, ITabPage } from './global-state.types';

/**
 * @summary Creates the browser {@linkcode IEnvironmentSource}.
 *
 * @description
 * Listens to `online` and `offline` on `window`, and `visibilitychange` on
 * `document`. Where those do not exist (Node, workers), it reports online and
 * visible and never notifies.
 *
 * @example
 * Example 1: The default
 * ```ts
 * const environment = createBrowserEnvironment();
 * ```
 *
 * @example
 * Example 2: Passing it to Global State
 * ```ts
 * createGlobalState({ environment: createBrowserEnvironment() });
 * ```
 *
 * @param {typeof globalThis} [scope=globalThis] The global scope to read.
 * @returns {IEnvironmentSource} The source.
 *
 * @public
 */
export function createBrowserEnvironment(
  scope: typeof globalThis = globalThis,
): IEnvironmentSource {
  const navigatorRef = scope.navigator as Navigator | undefined;
  const documentRef = (scope as { document?: Document }).document;
  return {
    online: () => navigatorRef?.onLine ?? true,
    visible: () => (documentRef ? documentRef.visibilityState !== 'hidden' : true),
    subscribe(listener) {
      const add = (scope as { addEventListener?: typeof addEventListener }).addEventListener;
      if (typeof add !== 'function') return () => {};
      scope.addEventListener(DOM_EVENT.ONLINE, listener);
      scope.addEventListener(DOM_EVENT.OFFLINE, listener);
      documentRef?.addEventListener(DOM_EVENT.VISIBILITYCHANGE, listener);
      return () => {
        scope.removeEventListener(DOM_EVENT.ONLINE, listener);
        scope.removeEventListener(DOM_EVENT.OFFLINE, listener);
        documentRef?.removeEventListener(DOM_EVENT.VISIBILITYCHANGE, listener);
      };
    },
  };
}

/**
 * @summary The Web Locks of the browser, or `null` without them.
 * @returns {ITabLocks | null} The locks.
 * @internal
 */
export function defaultTabLocks(): ITabLocks | null {
  return typeof navigator !== 'undefined' && navigator.locks
    ? (navigator.locks as unknown as ITabLocks)
    : null;
}

/**
 * @summary Opens a `BroadcastChannel`, or returns `null` without the API.
 * @param {string} name The name of the channel.
 * @returns {BroadcastChannel | null} The channel.
 * @internal
 */
export function openChannel(name: string): BroadcastChannel | null {
  return typeof BroadcastChannel === 'function' ? new BroadcastChannel(name) : null;
}

/**
 * @summary The page (`globalThis`) as a source of page events, or `null` without events.
 * @returns {ITabPage | null} The page.
 * @internal
 */
export function defaultTabPage(): ITabPage | null {
  return typeof globalThis.addEventListener === 'function'
    ? (globalThis as unknown as ITabPage)
    : null;
}

/**
 * @summary Tells whether the document is visible. Without a document, `true`.
 * @returns {boolean} `true` when the page is not hidden.
 * @internal
 */
export function isDocumentVisible(): boolean {
  return typeof document === 'undefined' || document.visibilityState !== 'hidden';
}

/**
 * @summary `sessionStorage`, or `undefined` where it does not exist.
 * @returns {Storage | undefined} The storage.
 * @internal
 */
export function defaultSessionStorage(): Storage | undefined {
  return (globalThis as { sessionStorage?: Storage }).sessionStorage;
}

/**
 * @summary Calls a function after the current task.
 * @param {() => void} run The function.
 * @returns {void}
 * @internal
 */
export function later(run: () => void): void {
  setTimeout(run, 0);
}

/**
 * @summary Sends one request of the reachability probe.
 * @description
 * A `no-cors` GET without cookies, referrer or cache (CC-15). A `no-cors`
 * request gives an opaque response for any answer of the server (2xx, 3xx,
 * 4xx, 5xx, also without CORS headers), and rejects only when the request
 * did not reach the server: no connection, no DNS answer, a TLS failure, a
 * connection that closed before an answer, or the end of `signal`
 * (`pnpm check:reachability` checks this in each browser engine). The
 * request follows redirects: the Fetch standard does not allow
 * `redirect: 'manual'` with `no-cors`. The body is not read: it is
 * cancelled, so a runtime without CORS (Node, Deno, Bun) frees the
 * connection at once.
 * @param {(url: string, init: RequestInit) => Promise<unknown>} send The `fetch` function.
 * @param {string} url The URL of the probe.
 * @param {AbortSignal} signal Stops the request (the timeout, or the end of the probe).
 * @returns {Promise<void>} Resolves when the request reached the server.
 * @throws {unknown} The error of `send` when the request did not reach the server.
 * @internal
 */
export async function sendProbe(
  send: (url: string, init: RequestInit) => Promise<unknown>,
  url: string,
  signal: AbortSignal,
): Promise<void> {
  const response = await send(url, {
    mode: 'no-cors',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    cache: 'no-store',
    signal,
  });
  // The probe does not read the body. Outside a browser (Node, Deno, Bun) the response is
  // not opaque, and a body that nobody reads keeps the connection until garbage collection.
  const body = (response as { body?: { cancel?: () => Promise<void> } | null } | null)?.body;
  if (typeof body?.cancel === 'function') body.cancel().catch(() => {});
}

/**
 * @summary The `fetch` function of the runtime.
 * @returns {(url: string, init: RequestInit) => Promise<unknown>} `fetch`, bound to `globalThis`.
 * @internal
 */
export function defaultFetch(): (url: string, init: RequestInit) => Promise<unknown> {
  return (url, init) => globalThis.fetch(url, init);
}

/**
 * @summary The protocol of the page, for example `'https:'`, or `undefined` without a page.
 * @returns {string | undefined} The protocol.
 * @internal
 */
export function pageProtocol(): string | undefined {
  return (globalThis as { location?: { protocol?: string } }).location?.protocol;
}
