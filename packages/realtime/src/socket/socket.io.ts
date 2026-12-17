/**
 * @fileoverview
 * @summary The I/O of the socket processor: the WebSocket and the timers.
 * @description Every effect outside the process is in this file (conventions, C-09).
 * @author MathAid
 */

import type { ISocketLike } from '../realtime.types';

/**
 * @summary Opens a WebSocket.
 * @param {string} url The URL.
 * @param {string | string[]} [protocols] The subprotocols.
 * @returns {ISocketLike} The socket.
 * @internal
 */
export function openWebSocket(url: string, protocols?: string | string[]): ISocketLike {
  return new WebSocket(url, protocols) as unknown as ISocketLike;
}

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
