/**
 * @fileoverview
 * @summary The Bun binding of `@webkrnl/server-core`: the `fetch` and `websocket` handlers of `Bun.serve`.
 * @description
 * Implements docs/ARCHITECTURE.md §25.2. Bun serves web `Request` and
 * `Response` objects, so the HTTP fallback needs no conversion. The socket
 * uses `server.upgrade` and the `websocket` handlers of `Bun.serve`.
 *
 * ```text
 *   Bun.serve({ fetch, websocket })
 *     fetch: core.socketPath --> server.upgrade(request, { data }) --> websocket.open --> core.connect
 *            core.httpPath/* --> core.handleHttp(request)
 *            another path    --> fallback(request), or 404
 *     websocket.message (text) --> connection.receive;  websocket.close --> connection.closed
 *   ```
 *
 * @example
 * A server
 * ```ts
 * import { createServerCore } from '@webkrnl/server-core';
 * import { createBunHandlers } from '@webkrnl/server-bun';
 *
 * Bun.serve({ port: 8080, ...createBunHandlers(createServerCore({ authenticate })) });
 * ```
 *
 * @author MathAid
 */

import type { IServerCore } from '@webkrnl/server-core';

import type { IBunHandlerOptions, IBunHandlers } from './server-bun.types';

/**
 * @summary Creates the handlers of `Bun.serve` for WebKrnl.
 *
 * @description
 * A request on `core.socketPath` becomes a socket of the core. A request on
 * `core.httpPath` goes to `core.handleHttp`. Another request goes to
 * `fallback`, or gets `404`. A failed upgrade gets `400`. The largest frame
 * is `core.maxFrameBytes`.
 *
 * @example
 * Example 1: WebKrnl alone
 * ```ts
 * Bun.serve({ port: 8080, ...createBunHandlers(core) });
 * ```
 *
 * @example
 * Example 2: An application beside it
 * ```ts
 * Bun.serve({ ...createBunHandlers(core, { fallback: (request) => app.fetch(request) }) });
 * ```
 *
 * @param {IServerCore} core The handler of the protocol.
 * @param {IBunHandlerOptions} [options] The fallback.
 * @returns {IBunHandlers} The `fetch` and `websocket` handlers.
 *
 * @public
 */
export function createBunHandlers(
  core: IServerCore,
  options: IBunHandlerOptions = {},
): IBunHandlers {
  return {
    async fetch(request, server) {
      if (new URL(request.url).pathname === core.socketPath) {
        if (server.upgrade(request, { data: { request, connection: null } })) return undefined;
        return new Response('The WebSocket upgrade failed.', { status: 400 });
      }
      const answer = await core.handleHttp(request);
      if (answer) return answer;
      return options.fallback
        ? await options.fallback(request)
        : new Response('Not found', { status: 404 });
    },
    websocket: {
      maxPayloadLength: core.maxFrameBytes,
      open(ws) {
        ws.data.connection = core.connect(
          { send: (text) => void ws.send(text), close: (code, reason) => ws.close(code, reason) },
          ws.data.request,
        );
      },
      message(ws, message) {
        if (typeof message === 'string') ws.data.connection?.receive(message);
      },
      close(ws) {
        ws.data.connection?.closed();
      },
    },
  };
}
