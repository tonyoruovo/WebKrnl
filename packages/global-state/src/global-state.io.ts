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
