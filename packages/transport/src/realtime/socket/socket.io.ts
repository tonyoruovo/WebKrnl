/**
 * @fileoverview
 * @summary The I/O of the socket processor: the WebSocket. The timers come from `@webkrnl/core`.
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
