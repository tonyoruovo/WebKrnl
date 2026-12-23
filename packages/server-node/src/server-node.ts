/**
 * @fileoverview
 * @summary The Node binding of `@webkrnl/server-core`: the socket on an `http` or `https` server, and the HTTP fallback.
 * @description
 * Implements docs/ARCHITECTURE.md §25.2. Node has no WebSocket server, so
 * the binding uses the `ws` package. It has no rule of the protocol: it only
 * gives the sockets and the requests of Node to the core.
 *
 * ```text
 *   http.Server 'upgrade' on core.socketPath --> ws.handleUpgrade --> core.connect(socket, request)
 *                                                 ws 'message' (text) --> connection.receive(text)
 *                                                 ws 'close'          --> connection.closed()
 *   request on core.httpPath/* --> Request --> core.handleHttp --> Response --> ServerResponse
 *   ```
 *
 * @example
 * A server for WebKrnl alone
 * ```ts
 * import { createServerCore } from '@webkrnl/server-core';
 * import { createNodeServer } from '@webkrnl/server-node';
 *
 * createNodeServer(createServerCore({ authenticate })).listen(8080);
 * ```
 *
 * @author MathAid
 */

import type { IncomingMessage, Server } from 'node:http';
import type { Server as HttpsServer } from 'node:https';
import type { Duplex } from 'node:stream';

import type { IServerCore } from '@webkrnl/server-core';

import {
  createHttpServer,
  createSocketServer,
  readBody,
  toRequest,
  writeResponse,
} from './server-node.io';
import type { IAttachOptions, INodeServerOptions, TNodeHttpHandler } from './server-node.types';

/**
 * @summary Accepts the sockets of WebKrnl on an `http` or `https` server.
 *
 * @description
 * Listens to `upgrade` on `core.socketPath`. An upgrade on another path is
 * left to the other listeners (for example the hot reload of a dev server).
 * When no other listener exists, it gets `404` and closes. The largest frame
 * is `core.maxFrameBytes`. The function returns the function that stops: it
 * removes the listener and closes the sockets of WebKrnl.
 *
 * @example
 * Example 1: Beside an application
 * ```ts
 * const server = createServer(app);
 * const detach = attachWebKrnl(server, core);
 * server.listen(8080);
 * ```
 *
 * @example
 * Example 2: Stopping
 * ```ts
 * detach();
 * await core.close();
 * ```
 *
 * @param {Server | HttpsServer} server The server of Node.
 * @param {IServerCore} core The handler.
 * @param {IAttachOptions} [options] The reporter of socket errors.
 * @returns {() => void} Stops accepting sockets, and closes the open ones.
 *
 * @public
 */
export function attachWebKrnl(
  server: Server | HttpsServer,
  core: IServerCore,
  options: IAttachOptions = {},
): () => void {
  const sockets = createSocketServer(core.maxFrameBytes);
  const report = (error: unknown) => options.onError?.(error);
  const onUpgrade = (req: IncomingMessage, socket: Duplex, head: Buffer) => {
    const path = new URL(req.url ?? '/', 'http://localhost').pathname;
    if (path !== core.socketPath) {
      // Another listener may own this path. Without one, nobody answers it.
      if (server.listenerCount('upgrade') === 1) {
        socket.end('HTTP/1.1 404 Not Found\r\nConnection: close\r\n\r\n');
      }
      return;
    }
    sockets.handleUpgrade(req, socket, head, (ws) => {
      const connection = core.connect(
        { send: (text) => ws.send(text), close: (code, reason) => ws.close(code, reason) },
        toRequest(req),
      );
      ws.on('message', (data, isBinary) => {
        if (!isBinary) connection.receive(data.toString());
      });
      ws.on('close', () => connection.closed());
      ws.on('error', report);
    });
  };
  server.on('upgrade', onUpgrade);
  return () => {
    server.off('upgrade', onUpgrade);
    for (const ws of sockets.clients) ws.terminate();
    sockets.close();
  };
}

/**
 * @summary Creates the HTTP handler of the fallback (`POST <httpPath>/publish`, `GET <httpPath>/poll`).
 *
 * @description
 * The handler answers a request of WebKrnl and returns `true`. For another
 * path it returns `false` and writes nothing. A body larger than
 * `core.maxFrameBytes` gets `413`. A body that a framework parsed already
 * (`req.body`) is used as JSON. A poll stops when the client goes.
 *
 * @example
 * Example 1: In a server of Node
 * ```ts
 * const handle = createNodeHttpHandler(core);
 * createServer(async (req, res) => { if (!(await handle(req, res))) app(req, res); });
 * ```
 *
 * @example
 * Example 2: As middleware
 * ```ts
 * app.use((req, res, next) => void handle(req, res).then((done) => done || next()));
 * ```
 *
 * @param {IServerCore} core The handler.
 * @returns {TNodeHttpHandler} The HTTP handler.
 *
 * @public
 */
export function createNodeHttpHandler(core: IServerCore): TNodeHttpHandler {
  return async (req, res) => {
    const path = new URL(req.url ?? '/', 'http://localhost').pathname;
    if (!path.startsWith(`${core.httpPath}/`)) return false;
    const body =
      req.method === 'GET' || req.method === 'HEAD'
        ? null
        : await readBody(req, core.maxFrameBytes);
    if (req.method !== 'GET' && req.method !== 'HEAD' && body === null) {
      await writeResponse(Response.json({ error: 'The body is too large.' }, { status: 413 }), res);
      return true;
    }
    const gone = new AbortController();
    res.on('close', () => {
      if (!res.writableEnded) gone.abort();
    });
    const response = await core.handleHttp(toRequest(req, body, gone.signal));
    if (!response) return false;
    if (!res.destroyed) await writeResponse(response, res);
    return true;
  };
}

/**
 * @summary Creates an `http` server with the socket and the HTTP fallback of WebKrnl.
 *
 * @description
 * A request whose path is not of WebKrnl goes to `fallback`, or gets `404`.
 * Closing the server (`server.close()`) does not close the core: call
 * `core.close()` too.
 *
 * @example
 * Example 1: WebKrnl alone
 * ```ts
 * createNodeServer(core).listen(8080);
 * ```
 *
 * @example
 * Example 2: An application beside it
 * ```ts
 * createNodeServer(core, { fallback: (req, res) => app(req, res) }).listen(8080);
 * ```
 *
 * @param {IServerCore} core The handler.
 * @param {INodeServerOptions} [options] The fallback and the reporter of socket errors.
 * @returns {Server} The server. Call `listen` on it.
 *
 * @public
 */
export function createNodeServer(core: IServerCore, options: INodeServerOptions = {}): Server {
  const handle = createNodeHttpHandler(core);
  const server = createHttpServer((req, res) => {
    handle(req, res)
      .then((done) => {
        if (done) return;
        if (options.fallback) options.fallback(req, res);
        else res.writeHead(404, { 'content-type': 'text/plain' }).end('Not found');
      })
      .catch((error: unknown) => {
        options.onError?.(error);
        if (!res.headersSent) res.writeHead(500).end();
      });
  });
  const detach = attachWebKrnl(server, core, options);
  server.on('close', detach);
  return server;
}
