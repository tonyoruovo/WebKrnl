/**
 * @fileoverview
 * @summary The I/O of `@webkrnl/server-node`: requests and responses of Node, as web `Request` and `Response`.
 * @description Every effect outside the process is in this file (conventions, C-09).
 * @author MathAid
 */

import {
  createServer,
  type IncomingMessage,
  type RequestListener,
  type Server,
  type ServerResponse,
} from 'node:http';
import type { TLSSocket } from 'node:tls';

import { WebSocketServer } from 'ws';

/**
 * @summary Creates an `http` server of Node.
 * @param {RequestListener} listener Answers each request.
 * @returns {Server} The server.
 * @internal
 */
export function createHttpServer(listener: RequestListener): Server {
  return createServer(listener);
}

/**
 * @summary Creates a WebSocket server of `ws` that takes the upgrades that the caller gives it.
 * @param {number} maxPayload The largest frame, in bytes. `ws` closes a socket with a larger frame (1009).
 * @returns {WebSocketServer} The server.
 * @internal
 */
export function createSocketServer(maxPayload: number): WebSocketServer {
  return new WebSocketServer({ noServer: true, maxPayload });
}

/**
 * @summary Makes a web `Request` from a request of Node.
 * @param {IncomingMessage} req The request of Node.
 * @param {Uint8Array<ArrayBuffer> | null} [body] The body, already read.
 * @param {AbortSignal} [signal] Ends when the client goes.
 * @returns {Request} The web request.
 * @internal
 */
export function toRequest(
  req: IncomingMessage,
  body: Uint8Array<ArrayBuffer> | null = null,
  signal?: AbortSignal,
): Request {
  const encrypted = (req.socket as TLSSocket).encrypted === true;
  const url = `${encrypted ? 'https' : 'http'}://${req.headers.host ?? 'localhost'}${req.url ?? '/'}`;
  const headers = new Headers();
  for (const [name, value] of Object.entries(req.headers)) {
    if (value === undefined) continue;
    for (const item of Array.isArray(value) ? value : [value]) headers.append(name, item);
  }
  return new Request(url, {
    method: req.method ?? 'GET',
    headers,
    ...(body && req.method !== 'GET' && req.method !== 'HEAD' ? { body } : {}),
    ...(signal ? { signal } : {}),
  });
}

/**
 * @summary Reads the body of a request of Node, up to a size.
 * @description A framework that parsed the body already (for example
 * `express.json()`) leaves `req.body`: the function uses it as JSON.
 * @param {IncomingMessage} req The request.
 * @param {number} max The largest body, in bytes.
 * @returns {Promise<Uint8Array<ArrayBuffer> | null>} The body, or `null` when it is larger than `max`.
 * @internal
 */
export async function readBody(
  req: IncomingMessage,
  max: number,
): Promise<Uint8Array<ArrayBuffer> | null> {
  const parsed = (req as IncomingMessage & { body?: unknown }).body;
  if (parsed !== undefined && req.readableEnded) {
    return new TextEncoder().encode(typeof parsed === 'string' ? parsed : JSON.stringify(parsed));
  }
  const chunks: Uint8Array[] = [];
  let size = 0;
  for await (const chunk of req as AsyncIterable<Uint8Array | string>) {
    const bytes = typeof chunk === 'string' ? new TextEncoder().encode(chunk) : chunk;
    size += bytes.length;
    if (size > max) return null;
    chunks.push(bytes);
  }
  const body = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.length;
  }
  return body;
}

/**
 * @summary Writes a web `Response` to a response of Node.
 * @param {Response} response The web response.
 * @param {ServerResponse} res The response of Node.
 * @returns {Promise<void>} Resolves when the response is written.
 * @internal
 */
export async function writeResponse(response: Response, res: ServerResponse): Promise<void> {
  const body = new Uint8Array(await response.arrayBuffer());
  res.writeHead(response.status, Object.fromEntries(response.headers));
  res.end(body);
}
