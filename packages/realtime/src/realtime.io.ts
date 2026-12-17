/**
 * @fileoverview
 * @summary The I/O of `@webkrnl/realtime`: the socket worker and timers.
 * @description Every effect outside the process is in this file (conventions, C-09).
 * The socket of the worker has its own I/O file, `socket/socket.io.ts`.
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
 * @summary Calls a function at a fixed interval. A Node timer does not keep the process alive.
 * @param {number} ms The interval, in milliseconds.
 * @param {() => void} tick The function.
 * @returns {() => void} Stops the interval.
 * @internal
 */
export function every(ms: number, tick: () => void): () => void {
  const timer = setInterval(tick, ms);
  (timer as { unref?: () => void }).unref?.();
  return () => clearInterval(timer);
}

/**
 * @summary Waits for a delay.
 * @param {number} ms The delay, in milliseconds.
 * @returns {Promise<void>} Resolves after the delay.
 * @internal
 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * @summary Starts the socket processor in a dedicated Worker.
 * @returns {Worker} The worker.
 * @internal
 */
export function startSocketWorker(): Worker {
  return new Worker(new URL('./socket/socket.worker.ts', import.meta.url), { type: 'module' });
}
