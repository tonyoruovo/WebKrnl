/**
 * @fileoverview
 * @summary A small request/response protocol over any `MessagePort`-like object.
 * @description
 * Shared by worker hosts (handshake, calls, heartbeats) and `MessageChannel`
 * transports (envelopes). Each side can both send requests and answer them.
 *
 * ```text
 *   { rpc: 1, k: 'req',  id, op, data }        request
 *   { rpc: 1, k: 'res',  id, ok: true, value }  reply
 *   { rpc: 1, k: 'res',  id, ok: false, error } failure: { name, message, stack }
 *   { rpc: 1, k: 'note', op, data }             one-way message
 *   ```
 *
 * Messages without `rpc: 1` are ignored, so a port can carry other traffic.
 *
 * @example
 * Two endpoints over a MessageChannel
 * ```ts
 * import { RpcEndpoint } from '@webkrnl/core';
 *
 * const { port1, port2 } = new MessageChannel();
 * const client = new RpcEndpoint(port1);
 * const server = new RpcEndpoint(port2);
 * server.handle('add', ({ x, y }: { x: number; y: number }) => x + y);
 * await client.request('add', { x: 1, y: 2 }); // 3
 * ```
 *
 * @example
 * Talking to a worker
 * ```ts
 * const worker = new Worker(new URL('./x.worker.ts', import.meta.url), { type: 'module' });
 * const endpoint = new RpcEndpoint(worker);
 * await endpoint.request('hello', null, { timeoutMs: 5_000 });
 * ```
 *
 * @throws {RpcTimeoutError} From {@linkcode RpcEndpoint.request} when no reply arrives in time.
 * @throws {RpcClosedError} For requests made or pending when the endpoint closes.
 * @throws {RemoteError} When the other side's handler throws.
 * @author MathAid
 */
