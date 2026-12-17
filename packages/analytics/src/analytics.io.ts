/**
 * @fileoverview
 * @summary The I/O of the Analytics subsystem: the HTTP send, the beacon, the page events, the online state of the browser and the timer.
 * @description
 * Every effect outside the process is in this file (conventions, C-09). A
 * function that starts something returns the function that stops it.
 * @author MathAid
 */

import { AnalyticsSendError } from './analytics.error';
import type { IAnalyticsBatch } from './analytics.types';

/**
 * @summary Sends a beacon with `navigator.sendBeacon`, if the runtime has it.
 * @example
 * Example 1: When the page hides
 * ```ts
 * sendBeacon('/t/batch', JSON.stringify(batch)); // true when the browser accepted it
 * ```
 * @param {string} url The URL.
 * @param {string} body The JSON body.
 * @returns {boolean} `true` when the browser accepted the beacon. `false` without `sendBeacon`.
 * @public
 */
export function sendBeacon(url: string, body: string): boolean {
  return typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function'
    ? navigator.sendBeacon(url, new Blob([body], { type: 'application/json' }))
    : false;
}

/**
 * @summary Posts a batch as JSON with `fetch`. The batch id is the `Idempotency-Key`.
 * @example
 * Example 1: Without Network
 * ```ts
 * await postBatch('/t/batch', batch);
 * ```
 * @param {string} endpoint The URL.
 * @param {IAnalyticsBatch} batch The batch.
 * @returns {Promise<void>} Resolves when the endpoint accepted the batch.
 * @throws {AnalyticsSendError} When the endpoint answers with an error status.
 * @public
 */
export async function postBatch(endpoint: string, batch: IAnalyticsBatch): Promise<void> {
  const response = await fetch(endpoint, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'idempotency-key': batch.id },
    body: JSON.stringify(batch),
  });
  if (!response.ok) throw new AnalyticsSendError(response.status);
}

/**
 * @summary Listens to the page: the network comes back, and the page hides.
 * @description `onHide` runs on `pagehide`, and on `visibilitychange` when the page is hidden.
 * Outside a browser it listens to nothing.
 * @example
 * Example 1: Sending when the network comes back
 * ```ts
 * const stop = watchPage({ onOnline: () => void drain(), onHide: hide });
 * ```
 * @param {object} handlers The handlers.
 * @returns {() => void} Stops listening.
 * @public
 */
export function watchPage(handlers: { onOnline(): void; onHide(): void }): () => void {
  if (typeof addEventListener !== 'function') return () => {};
  const onOnline = () => handlers.onOnline();
  const onPageHide = () => handlers.onHide();
  const onVisibility = () => {
    if (typeof document === 'undefined' || document.visibilityState === 'hidden') handlers.onHide();
  };
  addEventListener('online', onOnline);
  addEventListener('pagehide', onPageHide);
  addEventListener('visibilitychange', onVisibility);
  return () => {
    removeEventListener('online', onOnline);
    removeEventListener('pagehide', onPageHide);
    removeEventListener('visibilitychange', onVisibility);
  };
}

/**
 * @summary Calls a function at a fixed interval.
 * @example
 * Example 1: The batch timer
 * ```ts
 * const stop = every(30_000, () => void flush());
 * ```
 * @param {number} ms The interval, in milliseconds.
 * @param {() => void} tick The function.
 * @returns {() => void} Stops the interval.
 * @public
 */
export function every(ms: number, tick: () => void): () => void {
  const timer = setInterval(tick, ms);
  return () => clearInterval(timer);
}

/**
 * @summary The online state of the browser. Outside a browser it is `true`.
 * @returns {boolean} `false` only if `navigator.onLine` is `false`.
 * @internal
 */
export function browserOnline(): boolean {
  return typeof navigator === 'undefined' || navigator.onLine !== false;
}
