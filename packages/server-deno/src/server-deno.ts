/**
 * @fileoverview
 * @summary The Deno binding of `@webkrnl/server-core`: a handler for `Deno.serve`.
 * @description
 * Implements docs/ARCHITECTURE.md §25.2. Deno serves web `Request` and
 * `Response` objects, so the HTTP fallback needs no conversion. The socket
 * uses `Deno.upgradeWebSocket`.
 *
 * ```text
 *   Deno.serve(handler)
 *     core.socketPath + 'upgrade: websocket' --> Deno.upgradeWebSocket --> core.connect(socket, request)
 *     core.httpPath/*                        --> core.handleHttp(request)
 *     another path                           --> fallback(request), or 404
 *   ```
 *
 * @example
 * A server
 * ```ts
 * import { createServerCore } from '@webkrnl/server-core';
 * import { createDenoHandler } from '@webkrnl/server-deno';
 *
 * Deno.serve({ port: 8080 }, createDenoHandler(createServerCore({ authenticate })));
 * ```
 *
 * @author MathAid
 */

import type { IServerConnection, IServerCore } from '@webkrnl/server-core';

import { denoRuntime } from './server-deno.io';
import type { IDenoHandlerOptions } from './server-deno.types';

/**
 * @summary Creates the handler of `Deno.serve` for WebKrnl.
 *
 * @description
 * A request on `core.socketPath` with `upgrade: websocket` becomes a socket
 * of the core. A request on `core.httpPath` goes to `core.handleHttp`.
 * Another request goes to `fallback`, or gets `404`. A request on the socket
 * path without an upgrade gets `426`.
 *
 * @example
 * Example 1: WebKrnl alone
 * ```ts
 * Deno.serve({ port: 8080 }, createDenoHandler(core));
 * ```
 *
 * @example
 * Example 2: An application beside it
 * ```ts
 * Deno.serve(createDenoHandler(core, { fallback: (request) => app.fetch(request) }));
 * ```
 *
 * @param {IServerCore} core The handler of the protocol.
 * @param {IDenoHandlerOptions} [options] The fallback and the reporter of socket errors.
 * @returns {(request: Request) => Promise<Response>} The handler for `Deno.serve`.
 * @throws {DenoRuntimeError} From the handler, for an upgrade outside Deno.
 *
 * @public
 */
export function createDenoHandler(
  core: IServerCore,
  options: IDenoHandlerOptions = {},
): (request: Request) => Promise<Response> {
  return async (request) => {
    if (new URL(request.url).pathname === core.socketPath) {
      if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') {
        return new Response('Expected a WebSocket upgrade.', { status: 426 });
      }
      // Deno closes the request when it upgrades it: keep a copy of the URL and the headers.
      const upgrade = new Request(request.url, { headers: request.headers });
      const { socket, response } = denoRuntime().upgradeWebSocket(request);
      // The connection starts at once, so no frame is lost before the `open` event.
      // What the core sends before that event waits in a queue.
      let open = false;
      const waiting: string[] = [];
      const connection: IServerConnection = core.connect(
        {
          send: (text) => (open ? socket.send(text) : void waiting.push(text)),
          close: (code, reason) => socket.close(code, reason),
        },
        upgrade,
      );
      socket.onopen = () => {
        open = true;
        for (const text of waiting.splice(0)) socket.send(text);
      };
      socket.onmessage = (event) => {
        if (typeof event.data === 'string') connection.receive(event.data);
      };
      socket.onclose = () => connection.closed();
      socket.onerror = (event) => options.onError?.(event);
      return response;
    }
    const answer = await core.handleHttp(request);
    if (answer) return answer;
    return options.fallback
      ? await options.fallback(request)
      : new Response('Not found', { status: 404 });
  };
}
