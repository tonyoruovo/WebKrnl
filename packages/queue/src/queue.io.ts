/**
 * @fileoverview
 * @summary The I/O of `@webkrnl/queue`: the timer of a retry.
 * @description Every effect outside the process is in this file (conventions, C-09).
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
