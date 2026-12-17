/**
 * @fileoverview
 * @summary The I/O of `@webkrnl/core` that more than one module uses: timers, microtasks and the browser history.
 * @description Every effect outside the process is in an I/O file (conventions, C-09).
 * A function that starts something returns the function that stops it.
 * The functions are internal: the package barrel does not export them.
 * @author MathAid
 */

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
 * @summary Calls a function at a fixed interval.
 * @param {number} ms The interval, in milliseconds.
 * @param {() => void} tick The function.
 * @returns {() => void} Stops the interval.
 * @internal
 */
export function every(ms: number, tick: () => void): () => void {
  const timer = setInterval(tick, ms);
  return () => clearInterval(timer);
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
