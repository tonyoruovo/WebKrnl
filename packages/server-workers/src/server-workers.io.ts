/**
 * @fileoverview
 * @summary The I/O of `@webkrnl/server-workers`: `WebSocketPair` and the `101` response of Workers.
 * @description Every effect outside the process is in this file (conventions, C-09).
 * @author MathAid
 */

import { WorkersRuntimeError } from './server-workers.error';
import type { IWorkersRuntime, IWorkersSocket } from './server-workers.types';

/**
 * @summary The runtime of Cloudflare Workers.
 * @returns {IWorkersRuntime} `pair` with `WebSocketPair`, and `upgrade` with the `101` response.
 * @throws {WorkersRuntimeError} From `pair`, when `WebSocketPair` does not exist.
 * @internal
 */
export function workersRuntime(): IWorkersRuntime {
  return {
    pair() {
      const Pair = (globalThis as { WebSocketPair?: new () => Record<string, IWorkersSocket> })
        .WebSocketPair;
      if (typeof Pair !== 'function') throw new WorkersRuntimeError();
      const pair = new Pair();
      return [pair[0]!, pair[1]!];
    },
    upgrade(client) {
      // Workers allows status 101 with a `webSocket`; other runtimes do not.
      return new Response(null, { status: 101, webSocket: client } as ResponseInit);
    },
  };
}
