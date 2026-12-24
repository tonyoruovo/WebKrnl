/**
 * @fileoverview
 * @summary The I/O of `@webkrnl/core` that more than one module uses: timers, microtasks and the browser history.
 * @description Every effect outside the process is in an I/O file (conventions, C-09).
 * A function that starts something returns the function that stops it.
 * `after`, `every` and `sleep` are public. The barrel of the package exports them. The other
 * functions are internal.
 * @author MathAid
 */

import { DOM_EVENT } from './shared.const';
import type { ITimerOptions } from './shared.types';

/**
 * @summary Calls a function once after a delay.
 * @description
 * Returns a cleanup function that cancels the call (C-09). With
 * `{ unref: true }`, the timer does not keep a Node, Bun or Deno process alive. Browsers
 * ignore that option. With `waitUntil`, the function gets a promise that settles when the
 * call runs (also when it throws) or when the cleanup cancels it.
 * @example
 * Example 1: A time-out that the caller can cancel
 * ```ts
 * const cancel = after(5_000, () => controller.abort());
 * await request;
 * cancel();
 * ```
 * @example
 * Example 2: A background timer that does not keep a Node test alive
 * ```ts
 * const cancel = after(60_000, refresh, { unref: true });
 * ```
 *
 * @example
 * Example 3: A Cloudflare Worker that answers at once and keeps running until the timer fires
 * ```ts
 * export default {
 *   async fetch(_req: Request, _env: unknown, ctx: ExecutionContext) {
 *     after(1_000, () => console.log('flushed'), {
 *       waitUntil: (promise) => ctx.waitUntil(promise),
 *     });
 *     return new Response('ok');
 *   },
 * };
 * ```
 * @param {number} ms The delay, in milliseconds.
 * @param {() => void} run The function.
 * @param {ITimerOptions} [options] `unref`: the timer does not keep a Node, Bun or Deno process alive.
 * `waitUntil`: gets a promise that settles when the call runs or is cancelled.
 * @returns {() => void} Cancels the call.
 * @public
 */
export function after(ms: number, run: () => void, options: ITimerOptions = {}): () => void {
  let settle: (() => void) | undefined;

  const timer = setTimeout(() => {
    try {
      run();
    } finally {
      settle?.();
    }
  }, ms);

  if (options.unref) unrefTimer(timer);
  options.waitUntil?.(
    new Promise<void>((resolve) => {
      settle = resolve;
    }),
  );

  return () => {
    clearTimeout(timer);
    settle?.(); // otherwise a cancelled timer leaves waitUntil pending
  };
}

/**
 * @summary Calls a function at a fixed interval.
 * @description
 * Returns a cleanup function that stops the interval (C-09). With
 * `{ unref: true }`, the interval does not keep a Node, Bun or Deno process alive.
 * Browsers ignore that option. With `waitUntil`, the function gets a promise that settles
 * only when the cleanup stops the interval, so give the interval a stop condition.
 * @example
 * Example 1: A poll that stops with the unit
 * ```ts
 * init: (ctx) => every(30_000, () => void poll()),
 * ```
 * @example
 * Example 2: A sweep that does not keep a Node test alive
 * ```ts
 * const stop = every(10_000, sweep, { unref: true });
 * ```
 * @example
 * Example 3: A Worker interval with a stop condition (the promise settles only at the stop)
 * ```ts
 * let attempts = 0;
 * const stop = every(1_000, () => {
 *   attempts += 1;
 *   if (attempts === 5) stop();
 * }, { waitUntil: (promise) => ctx.waitUntil(promise) });
 * ```
 * @param {number} ms The interval, in milliseconds.
 * @param {() => void} tick The function.
 * @param {ITimerOptions} [options] `unref`: the interval does not keep a Node, Bun or Deno process alive.
 * `waitUntil`: gets a promise that settles when the cleanup stops the interval.
 * @returns {() => void} Stops the interval.
 * @public
 */
export function every(ms: number, tick: () => void, options: ITimerOptions = {}): () => void {
  let settle: (() => void) | undefined;

  const timer = setInterval(tick, ms);

  if (options.unref) unrefTimer(timer);
  options.waitUntil?.(
    new Promise<void>((resolve) => {
      settle = resolve;
    }),
  );

  return () => {
    clearInterval(timer);
    settle?.(); // the only thing that ends waitUntil
  };
}

/**
 * @summary Waits for a delay.
 * @description
 * Resolves after `ms` milliseconds. With a `signal`, it rejects with the
 * reason of the signal when the signal aborts first, and it clears its timer.
 * @example
 * Example 1: A pause between two tries
 * ```ts
 * await sleep(1_000);
 * ```
 * @example
 * Example 2: A pause that stops with a request
 * ```ts
 * await sleep(backoffMs, controller.signal);
 * ```
 * @param {number} ms The delay, in milliseconds.
 * @param {AbortSignal} [signal] Stops the wait early.
 * @returns {Promise<void>} Resolves after the delay.
 * @throws {unknown} The reason of `signal` (the promise rejects with it) when the signal aborts before the delay ends.
 * @public
 */
export function sleep(ms: number, signal?: AbortSignal): Promise<void> {
  return new Promise((resolve, reject) => {
    if (signal?.aborted) {
      reject(signal.reason);
      return;
    }
    const onAbort = () => {
      clearTimeout(timer);
      reject(signal?.reason);
    };
    const timer = setTimeout(() => {
      signal?.removeEventListener(DOM_EVENT.ABORT, onAbort);
      resolve();
    }, ms);
    signal?.addEventListener(DOM_EVENT.ABORT, onAbort, { once: true });
  });
}

/**
 * @summary Lets a Node, Bun or Deno process exit while the timer waits. Browsers have no `unref`.
 * @description Node and Bun return a timer object with `unref`. Deno returns
 * a number, and has `Deno.unrefTimer(id)`.
 * @param {unknown} timer The value that `setTimeout` or `setInterval` returned.
 * @returns {void}
 */
function unrefTimer(timer: unknown): void {
  if (typeof timer === 'number') {
    (globalThis as { Deno?: { unrefTimer?: (id: number) => void } }).Deno?.unrefTimer?.(timer);
    return;
  }
  (timer as { unref?: () => void } | null)?.unref?.();
}

/**
 * @summary Calls a function as a microtask, after the current task.
 * @param {() => void} run The function.
 * @returns {void}
 * @internal
 */
export function microtask(run: () => void): void {
  queueMicrotask(run);
}

/**
 * @summary Throws an error in a later task, so that it reaches the global error handler and does not stop the caller.
 * @param {unknown} error The error.
 * @returns {void}
 * @internal
 */
export function rethrowLater(error: unknown): void {
  setTimeout(() => {
    throw error;
  });
}

/**
 * @summary Tells if the code runs in a page with a location and a history.
 * @returns {boolean} `true` if `location` and `history` are defined.
 * @internal
 */
export function hasBrowserHistory(): boolean {
  return typeof location !== 'undefined' && typeof history !== 'undefined';
}
