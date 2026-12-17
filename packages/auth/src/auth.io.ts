/**
 * @fileoverview
 * @summary The I/O of `@webkrnl/auth`: timers, the Web Lock of the refresh, the default `fetch` and the origin of the page.
 * @description
 * Every effect outside the process is in this file (conventions, C-09). A
 * function that starts something returns the function that stops it.
 * @author MathAid
 */

/**
 * @summary Calls a function once after a delay. A Node timer does not keep the process alive.
 * @example
 * Example 1: The refresh before the token expires
 * ```ts
 * const cancel = after(wait, () => void refreshNow());
 * ```
 * @param {number} ms The delay, in milliseconds.
 * @param {() => void} run The function.
 * @returns {() => void} Cancels the call.
 * @public
 */
export function after(ms: number, run: () => void): () => void {
  const timer = setTimeout(run, ms);
  (timer as { unref?: () => void }).unref?.();
  return () => clearTimeout(timer);
}

/**
 * @summary Waits for a delay.
 * @example
 * Example 1: A backoff between two attempts
 * ```ts
 * await sleep(500);
 * ```
 * @param {number} ms The delay, in milliseconds.
 * @returns {Promise<void>} Resolves after the delay.
 * @public
 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * @summary Runs work under a Web Lock, so only one tab does it at a time. Without Web Locks, it runs the work directly.
 * @example
 * Example 1: One refresh for all tabs
 * ```ts
 * await withLock('platform-auth:refresh', refresh);
 * ```
 * @param {string} name The name of the lock.
 * @param {() => Promise<T>} work The work.
 * @returns {Promise<T>} The result of the work.
 * @template T The result of the work.
 * @public
 */
export function withLock<T>(name: string, work: () => Promise<T>): Promise<T> {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  return locks ? locks.request(name, work) : work();
}

/**
 * @summary The global `fetch`, called late, so a test can replace it.
 * @param {RequestInfo | URL} input The resource.
 * @param {RequestInit} [init] The options.
 * @returns {Promise<Response>} The response.
 * @public
 */
export function defaultFetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response> {
  return globalThis.fetch(input, init);
}

/**
 * @summary The origin of the page, or `null` outside a page or for an opaque origin.
 * @returns {string | null} `location.origin`, if it is not empty and not `'null'`.
 * @internal
 */
export function pageOrigin(): string | null {
  return typeof location !== 'undefined' && location.origin && location.origin !== 'null'
    ? location.origin
    : null;
}
