/**
 * @fileoverview
 * @summary The I/O of `@webkrnl/transport`: the socket worker. The timers come from `@webkrnl/core`.
 * @description Every effect outside the process is in this file (conventions, C-09).
 * The socket of the worker has its own I/O file, `socket/socket.io.ts`.
 * @author MathAid
 */

/**
 * @summary Starts the socket processor in a dedicated Worker.
 * @returns {Worker} The worker.
 * @internal
 */
export function startSocketWorker(): Worker {
  return new Worker(new URL('./socket/socket.worker.ts', import.meta.url), { type: 'module' });
}
