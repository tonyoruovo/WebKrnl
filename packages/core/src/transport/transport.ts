/**
 * @fileoverview
 * @summary Transports: move packet envelopes between realms.
 * @description
 * An {@linkcode ITransport} carries envelopes to the other side and back:
 * one-way (`send`) or as a request with a reply (`request`). Two
 * implementations ship in M2:
 *
 * - **In-realm** ({@linkcode createInRealmTransportPair}): same thread, but
 *   with the same guarantees as a real boundary (structured clone, async
 *   delivery).
 * - **Port** ({@linkcode createPortTransport}): over a `MessagePort`, using the
 *   shared request/response protocol. {@linkcode createChannelTransportPair}
 *   wires two of them through a `MessageChannel`.
 *
 * ```text
 *   realm A                                   realm B
 *   transport.request(envelope)  ---------->  onEnvelope(handler)
 *                                <----------  handler's return value (the reply)
 *   transport.send(envelope)     ---------->  onEnvelope(handler), reply ignored
 *   ```
 *
 * The Queue (M3) routes through transports; the Window hub (M5) and the
 * Global transport (M8) add more.
 *
 * @example
 * Connecting the main thread to a worker
 * ```ts
 * import { createPortTransport } from '@webkrnl/core';
 *
 * const worker = new Worker(new URL('./realm.worker.ts', import.meta.url), { type: 'module' });
 * const transport = createPortTransport(worker);
 * const reply = await transport.request(envelope, { timeoutMs: 5_000 });
 * ```
 *
 * @example
 * Testing cross-realm code without workers
 * ```ts
 * import { createInRealmTransportPair } from '@webkrnl/core';
 *
 * const [main, other] = createInRealmTransportPair();
 * other.onEnvelope((envelope) => ({ received: envelope.eventId }));
 * await main.request(envelope); // { received: '...' }
 * ```
 *
 * @author MathAid
 */

import type { IPacketEnvelope } from '../packet/packet.types';
import { DOM_EVENT } from '../shared/shared.const';
import { after } from '../shared/shared.io';

import { ENVELOPE_OPERATION } from './transport.const';
import { RemoteError, RpcClosedError, RpcTimeoutError, NoHandlerError } from './transport.error';
import type { IPortLike, ITransport, TEnvelopeHandler, TRpcMessage } from './transport.types';
import { serializeError } from './transport.utils';

/**
 * @summary One end of the request/response protocol.
 *
 * @description
 * Wraps a {@linkcode IPortLike}. `handle` answers requests for an operation,
 * `request` sends one and resolves with the reply, `onNote` and `notify`
 * carry one-way messages, and `close` stops everything, rejecting pending
 * requests. Handler errors travel back as {@linkcode RemoteError}s.
 *
 * Worker hosts, `serveProcessor` and port transports are built on it. Use it
 * directly for any other request/response traffic over a port.
 *
 * @example
 * Example 1: Both sides over a MessageChannel
 * ```ts
 * const { port1, port2 } = new MessageChannel();
 * const a = new RpcEndpoint(port1);
 * const b = new RpcEndpoint(port2);
 * b.handle('add', ({ x, y }: { x: number; y: number }) => x + y);
 * await a.request('add', { x: 1, y: 2 }); // 3
 * ```
 *
 * @example
 * Example 2: Progress notes from a worker
 * ```ts
 * endpoint.onNote('progress', (value) => (bar.value = value as number));
 * ```
 *
 * @public
 */
export class RpcEndpoint {
  readonly #port: IPortLike;
  readonly #handlers = new Map<string, (data: unknown) => unknown>();
  readonly #notes = new Map<string, Set<(data: unknown) => void>>();
  readonly #pending = new Map<
    number,
    {
      resolve(value: unknown): void;
      reject(error: Error): void;
      cancel?: () => void;
    }
  >();
  #nextId = 1;
  #closed: Error | null = null;

  /** @summary Dispatches one incoming protocol message. @internal */
  readonly #onMessage = (event: MessageEvent) => {
    const message = event.data as TRpcMessage | undefined;
    if (!message || message.rpc !== 1) return;
    if (message.k === 'req') void this.#answer(message.id, message.op, message.data);
    else if (message.k === 'res') this.#settle(message);
    else for (const listener of this.#notes.get(message.op) ?? []) listener(message.data);
  };

  /**
   * @summary Creates an endpoint on a port, and starts the port.
   * @param {IPortLike} port The port to speak over. It is started immediately.
   */
  constructor(port: IPortLike) {
    this.#port = port;
    port.addEventListener(DOM_EVENT.MESSAGE, this.#onMessage);
    port.start?.();
  }

  /**
   * @summary Tells whether the endpoint is closed.
   * @returns {boolean} `true` once closed.
   */
  get closed(): boolean {
    return this.#closed !== null;
  }

  /**
   * @summary Answers requests for `op`. The handler's result (or thrown error) is the reply.
   * @param {string} op The operation name.
   * @param {(data: unknown) => unknown} handler Receives the request data; may be async.
   * @returns {() => void} Removes the handler.
   */
  handle(op: string, handler: (data: unknown) => unknown): () => void {
    this.#handlers.set(op, handler);
    return () => this.#handlers.delete(op);
  }

  /**
   * @summary Listens to one-way messages for `op`.
   * @param {string} op The operation name.
   * @param {(data: unknown) => void} listener Receives the message data.
   * @returns {() => void} Removes the listener.
   */
  onNote(op: string, listener: (data: unknown) => void): () => void {
    const listeners = this.#notes.get(op) ?? new Set();
    listeners.add(listener);
    this.#notes.set(op, listeners);
    return () => listeners.delete(listener);
  }

  /**
   * @summary Sends a request and resolves with the reply.
   * @template T The reply type.
   * @param {string} op The operation name.
   * @param {unknown} [data] The request data. Must be structured-cloneable.
   * @param {object} [options] `timeoutMs`: how long to wait for the reply.
   * @returns {Promise<T>} The reply.
   * @throws {RpcTimeoutError} When no reply arrives within `timeoutMs`.
   * @throws {RemoteError} When the other side's handler throws, or has no handler for `op`.
   * @throws {RpcClosedError} When the endpoint is (or becomes) closed.
   */
  request<T = unknown>(
    op: string,
    data?: unknown,
    options: { timeoutMs?: number } = {},
  ): Promise<T> {
    if (this.#closed) return Promise.reject(this.#closed);
    const id = this.#nextId++;
    return new Promise<T>((resolve, reject) => {
      const entry: {
        resolve(v: unknown): void;
        reject(e: Error): void;
        cancel?: () => void;
      } = {
        resolve: resolve as (v: unknown) => void,
        reject,
      };
      if (options.timeoutMs !== undefined) {
        entry.cancel = after(options.timeoutMs, () => {
          this.#pending.delete(id);
          reject(new RpcTimeoutError(`No reply to "${op}" within ${options.timeoutMs} ms.`));
        });
      }
      this.#pending.set(id, entry);
      this.#post({ rpc: 1, k: 'req', id, op, data });
    });
  }

  /**
   * @summary Sends a one-way message. Ignored once closed.
   * @param {string} op The operation name.
   * @param {unknown} [data] The message data. Must be structured-cloneable.
   */
  notify(op: string, data?: unknown): void {
    if (!this.#closed) this.#post({ rpc: 1, k: 'note', op, data });
  }

  /**
   * @summary Stops listening, rejects pending requests, and closes the port.
   * @description Calling it again has no effect.
   * @param {Error} [reason] What pending and later requests are rejected with. Defaults to an {@linkcode RpcClosedError}.
   */
  close(reason: Error = new RpcClosedError('The endpoint was closed.')): void {
    if (this.#closed) return;
    this.#closed = reason;
    this.#port.removeEventListener(DOM_EVENT.MESSAGE, this.#onMessage);
    for (const [id, entry] of this.#pending) {
      entry.cancel?.();
      entry.reject(reason);
      this.#pending.delete(id);
    }
    this.#port.close?.();
  }

  /** @summary Posts one protocol message. @internal */
  #post(message: TRpcMessage): void {
    this.#port.postMessage(message);
  }

  /**
   * @summary Runs the handler for a request and posts the reply or failure. @internal
   * @throws {NoHandlerError} When no handler is registered for the operation.
   */
  async #answer(id: number, op: string, data: unknown): Promise<void> {
    const handler = this.#handlers.get(op);
    try {
      if (!handler) throw new NoHandlerError(`No handler for "${op}".`);
      const value = await handler(data);
      if (!this.#closed) this.#post({ rpc: 1, k: 'res', id, ok: true, value });
    } catch (error) {
      if (!this.#closed)
        this.#post({ rpc: 1, k: 'res', id, ok: false, error: serializeError(error) });
    }
  }

  /** @summary Settles the pending request a reply belongs to. @internal */
  #settle(message: Extract<TRpcMessage, { k: 'res' }>): void {
    const entry = this.#pending.get(message.id);
    if (!entry) return;
    this.#pending.delete(message.id);
    entry.cancel?.();
    if (message.ok) entry.resolve(message.value);
    else entry.reject(new RemoteError(message.error));
  }
}

/**
 * @summary Creates a {@linkcode ITransport} over a `MessagePort`-like object.
 *
 * @description
 * Speaks the shared request/response protocol through an `RpcEndpoint`.
 * A request reaching a side with no handler rejects on the sending side.
 *
 * @example
 * Example 1: Over a worker
 * ```ts
 * const transport = createPortTransport(new Worker(url, { type: 'module' }));
 * ```
 *
 * @example
 * Example 2: Inside the worker, the other end
 * ```ts
 * const transport = createPortTransport(self as unknown as IPortLike);
 * transport.onEnvelope((envelope) => handle(envelope));
 * ```
 *
 * @param {IPortLike} port The port.
 * @returns {ITransport} The transport.
 *
 * @public
 */
export function createPortTransport(port: IPortLike): ITransport {
  const endpoint = new RpcEndpoint(port);
  let handler: TEnvelopeHandler | null = null;
  endpoint.handle(ENVELOPE_OPERATION, (envelope) => {
    if (!handler) throw new NoHandlerError('No envelope handler on the receiving side.');
    return handler(envelope as IPacketEnvelope, true);
  });
  endpoint.onNote(
    ENVELOPE_OPERATION,
    (envelope) => void handler?.(envelope as IPacketEnvelope, false),
  );
  return {
    send: (envelope) => endpoint.notify(ENVELOPE_OPERATION, envelope),
    request: (envelope, options) => endpoint.request(ENVELOPE_OPERATION, envelope, options),
    onEnvelope(next) {
      handler = next;
      return () => {
        if (handler === next) handler = null;
      };
    },
    close: () => endpoint.close(),
  };
}

/**
 * @summary Creates two transports connected through a new `MessageChannel`.
 *
 * @example
 * Example 1: Both ends in one realm, for tests
 * ```ts
 * const [a, b] = createChannelTransportPair();
 * b.onEnvelope(() => 'pong');
 * await a.request(envelope); // 'pong'
 * ```
 *
 * @example
 * Example 2: Closing both ends
 * ```ts
 * a.close();
 * b.close();
 * ```
 *
 * @returns {[ITransport, ITransport]} The two ends.
 *
 * @public
 */
export function createChannelTransportPair(): [ITransport, ITransport] {
  const { port1, port2 } = new MessageChannel();
  return [
    createPortTransport(port1 as unknown as IPortLike),
    createPortTransport(port2 as unknown as IPortLike),
  ];
}

/**
 * @summary Creates two transports connected in the same realm.
 *
 * @description
 * Envelopes and replies are structured-cloned and delivered in a later
 * microtask, so code tested in-realm behaves as it would across a real
 * boundary: no shared references, no synchronous delivery.
 *
 * @example
 * Example 1: Simulating another tab in a test
 * ```ts
 * const [tab, otherTab] = createInRealmTransportPair();
 * otherTab.onEnvelope((envelope) => otherKernel.deliver(envelope));
 * ```
 *
 * @example
 * Example 2: Payloads are copies
 * ```ts
 * const payload = { list: [1] };
 * b.onEnvelope((envelope) => { (envelope.payload as { list: number[] }).list.push(2); });
 * await a.request({ ...envelope, payload });
 * payload.list; // [1]
 * ```
 *
 * @returns {[ITransport, ITransport]} The two ends.
 *
 * @public
 */
export function createInRealmTransportPair(): [ITransport, ITransport] {
  type Side = { handler: TEnvelopeHandler | null; closed: boolean; peer?: Side };
  const a: Side = { handler: null, closed: false };
  const b: Side = { handler: null, closed: false, peer: a };
  a.peer = b;

  const make = (side: Side): ITransport => {
    /**
     * @throws {RpcClosedError} For requests made on, or pending in, a closed endpoint.
     * @throws {NoHandlerError} When the receiving side has no envelope handler.
     */
    const deliver = async (envelope: IPacketEnvelope, expectsReply: boolean) => {
      if (side.closed || side.peer!.closed) throw new RpcClosedError('The transport is closed.');
      const copy = structuredClone(envelope);
      await Promise.resolve();
      const handler = side.peer!.handler;
      if (!handler) throw new NoHandlerError('No envelope handler on the receiving side.');
      return structuredClone(await handler(copy, expectsReply));
    };
    return {
      send(envelope) {
        deliver(envelope, false).catch(() => {});
      },
      request: (envelope) => deliver(envelope, true) as Promise<never>,
      onEnvelope(handler) {
        side.handler = handler;
        return () => {
          if (side.handler === handler) side.handler = null;
        };
      },
      close() {
        side.closed = true;
      },
    };
  };
  return [make(a), make(b)];
}
