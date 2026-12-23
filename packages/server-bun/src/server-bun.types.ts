/**
 * @fileoverview
 * @summary The types of `@webkrnl/server-bun`, with the few types of Bun that it uses.
 * @author MathAid
 */

import type { IServerConnection } from '@webkrnl/server-core';

/**
 * @summary Options for {@linkcode createBunHandlers}.
 * @example
 * Example 1: An application beside WebKrnl
 * ```ts
 * createBunHandlers(core, { fallback: (request) => app.fetch(request) });
 * ```
 * @example
 * Example 2: The defaults
 * ```ts
 * createBunHandlers(core);
 * ```
 * @public
 */
export interface IBunHandlerOptions {
  /**
   * @summary Answers a request whose path is not of WebKrnl. The default answers `404`.
   */
  readonly fallback?: (request: Request) => Response | Promise<Response>;
}

/**
 * @summary The data that the binding keeps on each socket of Bun (`ws.data`).
 * @example
 * Example 1: The upgrade request
 * ```ts
 * ws.data.request.headers.get('cookie');
 * ```
 * @example
 * Example 2: The connection of the core
 * ```ts
 * ws.data.connection?.id;
 * ```
 * @public
 */
export interface IBunSocketData {
  /**
   * @summary The upgrade request.
   */
  readonly request: Request;
  /**
   * @summary The connection of the core, after `open`.
   */
  connection: IServerConnection | null;
}

/**
 * @summary A socket of Bun (`ServerWebSocket`), as the binding uses it.
 * @example
 * Example 1: Sending
 * ```ts
 * ws.send('{"type":"pong"}');
 * ```
 * @example
 * Example 2: Closing
 * ```ts
 * ws.close(1000, 'bye');
 * ```
 * @public
 */
export interface IBunWebSocket {
  /**
   * @summary The data of the socket.
   */
  readonly data: IBunSocketData;
  /**
   * @summary Sends one text frame.
   * @example
   * A frame
   * ```ts
   * ws.send('{"type":"pong"}');
   * ```
   * @param {string} data The frame.
   * @returns {unknown} The result of Bun (the number of bytes, or a status).
   */
  send(data: string): unknown;
  /**
   * @summary Closes the socket.
   * @example
   * Normal close
   * ```ts
   * ws.close(1000, 'bye');
   * ```
   * @param {number} [code] The close code.
   * @param {string} [reason] The reason.
   */
  close(code?: number, reason?: string): void;
}

/**
 * @summary The part of the server of Bun that the binding uses.
 * @example
 * Example 1: An upgrade
 * ```ts
 * server.upgrade(request, { data: { request, connection: null } });
 * ```
 * @example
 * Example 2: The result
 * ```ts
 * if (!server.upgrade(request, { data })) return new Response('Upgrade failed', { status: 400 });
 * ```
 * @public
 */
export interface IBunServer {
  /**
   * @summary Upgrades a request to a socket.
   * @example
   * In fetch
   * ```ts
   * server.upgrade(request, { data: { request, connection: null } });
   * ```
   * @param {Request} request The request.
   * @param {object} options `{ data }`: the data of the socket (`IBunSocketData`).
   * @returns {boolean} `true` when the upgrade started.
   */
  upgrade(request: Request, options: { data: IBunSocketData }): boolean;
}

/**
 * @summary The handlers of `Bun.serve` for WebKrnl.
 * @description Spread them into the options of `Bun.serve`.
 * @example
 * Example 1: A server
 * ```ts
 * Bun.serve({ port: 8080, ...createBunHandlers(core) });
 * ```
 * @example
 * Example 2: The largest frame
 * ```ts
 * createBunHandlers(core).websocket.maxPayloadLength; // core.maxFrameBytes
 * ```
 * @public
 */
export interface IBunHandlers {
  /**
   * @summary The `fetch` of `Bun.serve`.
   * @example
   * In Bun.serve
   * ```ts
   * Bun.serve({ fetch: handlers.fetch, websocket: handlers.websocket });
   * ```
   * @param {Request} request The request.
   * @param {IBunServer} server The server of Bun.
   * @returns {Promise<Response | undefined>} The response, or `undefined` after an upgrade.
   */
  fetch(request: Request, server: IBunServer): Promise<Response | undefined>;
  /**
   * @summary The `websocket` handlers of `Bun.serve`.
   */
  readonly websocket: {
    /**
     * @summary The largest frame, in bytes: `core.maxFrameBytes`.
     */
    readonly maxPayloadLength: number;
    /**
     * @summary Starts the connection of the core.
     * @param {IBunWebSocket} ws The socket.
     */
    open(ws: IBunWebSocket): void;
    /**
     * @summary Gives a text frame to the connection.
     * @param {IBunWebSocket} ws The socket.
     * @param {string | Uint8Array} message The frame. A binary frame is dropped.
     */
    message(ws: IBunWebSocket, message: string | Uint8Array): void;
    /**
     * @summary Ends the connection.
     * @param {IBunWebSocket} ws The socket.
     */
    close(ws: IBunWebSocket): void;
  };
}
