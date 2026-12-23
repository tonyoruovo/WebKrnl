import type { IPacketEnvelope } from '../packet/packet.types';
import type { TScope } from '../scope/scope.types';

/**
 * @summary Carries broadcasts of one scope beyond this tab.
 *
 * @description
 * `scope` is the scope it carries (`window` or `global`). `publish` sends one
 * envelope and must not throw for transport failures: the relay buffers,
 * retries or drops, and reports through its own status.
 *
 * @example
 * Example 1: Attaching the Window client to the NotificationCenter
 * ```ts
 * notification.commands.attachRelay({ scope: 'window', publish: (e) => client.publish(e) });
 * ```
 *
 * @example
 * Example 2: A relay for tests
 * ```ts
 * const sent: IPacketEnvelope[] = [];
 * const relay: IScopeRelay = { scope: 'window', publish: (e) => void sent.push(e) };
 * ```
 *
 * @public
 */
export interface IScopeRelay {
  /**
   * @summary The scope that the relay carries: `window` or `global`.
   * @description The NotificationCenter keeps one relay for each scope.
   */
  readonly scope: TScope;
  /**
   * @summary Sends one envelope beyond this tab.
   * @description The relay must not throw for a transport failure. It buffers,
   * retries or drops the envelope, and reports the problem in its own status.
   * @example
   * The Window transport as a relay
   * ```ts
   * notification.commands.attachRelay({ scope: 'window', publish: (e) => client.publish(e) });
   * ```
   * @param {IPacketEnvelope} envelope A broadcast of the relay's scope, sent from this tab.
   */
  publish(envelope: IPacketEnvelope): void;
}

/**
 * @summary Remembers the last N ids, to drop repeats.
 *
 * @example
 * Example 1: The first sighting
 * ```ts
 * dedupe.seen('m1'); // false: deliver it
 * dedupe.seen('m1'); // true: drop it
 * ```
 *
 * @example
 * Example 2: Forgetting the oldest
 * ```ts
 * const dedupe = createDeduplicator(2);
 * dedupe.seen('a'); dedupe.seen('b'); dedupe.seen('c');
 * dedupe.seen('a'); // false: 'a' was forgotten
 * ```
 *
 * @public
 */
export interface IDeduplicator {
  /**
   * @summary The largest number of ids that the deduplicator remembers.
   * @description When it is full, it forgets the oldest id.
   */
  readonly capacity: number;
  /**
   * @summary Records an id and says whether it was already remembered.
   * @example
   * Delivering each envelope one time
   * ```ts
   * if (!dedupe.seen(envelope.metadata.messageId)) deliver(envelope);
   * ```
   * @param {string} id A message id.
   * @returns {boolean} `true` for a repeat.
   */
  seen(id: string): boolean;
}

/**
 * @summary The parts of a `MessagePort` (or `Worker`, or worker scope) the protocol uses.
 *
 * @description
 * `postMessage`, `addEventListener` and `removeEventListener` for `message`
 * and `messageerror`, and the optional `start` and `close`. `MessagePort`,
 * `Worker`, a `SharedWorker`'s port, and a dedicated worker's global scope
 * all satisfy it.
 *
 * @example
 * Example 1: A MessagePort
 * ```ts
 * const port: IPortLike = new MessageChannel().port1;
 * ```
 *
 * @example
 * Example 2: Inside a dedicated worker
 * ```ts
 * const port = self as unknown as IPortLike;
 * ```
 *
 * @public
 */
export interface IPortLike {
  /**
   * @summary Sends a message to the other side.
   * @param {unknown} message A structured-cloneable message.
   */
  postMessage(message: unknown): void;
  /**
   * @summary Listens to incoming messages and to messages that cannot be deserialized.
   * @param {'message' | 'messageerror'} type The event type.
   * @param {(event: MessageEvent) => void} listener Called with each event.
   */
  addEventListener(type: 'message' | 'messageerror', listener: (event: MessageEvent) => void): void;
  /**
   * @summary Stops a listener.
   * @param {'message' | 'messageerror'} type The event type.
   * @param {(event: MessageEvent) => void} listener The listener to remove.
   */
  removeEventListener(
    type: 'message' | 'messageerror',
    listener: (event: MessageEvent) => void,
  ): void;
  /**
   * @summary Starts the delivery of messages.
   * @description A `MessagePort` that uses `addEventListener` needs this call. Other ports do not have it.
   */
  start?(): void;
  /**
   * @summary Closes the port.
   */
  close?(): void;
}

/**
 * @summary A request of the RPC protocol. The other side answers with a response that has the same `id`.
 * @internal
 */
export interface IRpcRequest {
  /** @summary The protocol marker: always `1`. */
  rpc: 1;
  /** @summary The kind of message: a request. */
  k: 'req';
  /** @summary The number of the request. The response carries the same number. */
  id: number;
  /** @summary The name of the operation. */
  op: string;
  /** @summary The argument of the operation. It must be structured-cloneable. */
  data: unknown;
}
/**
 * @summary A response of the RPC protocol when the operation succeeded.
 * @internal
 */
export interface IRpcOkResponse {
  /** @summary The protocol marker: always `1`. */
  rpc: 1;
  /** @summary The kind of message: a response. */
  k: 'res';
  /** @summary The number of the request that this response answers. */
  id: number;
  /** @summary `true`: the operation succeeded. */
  ok: true;
  /** @summary The result of the operation. */
  value: unknown;
}
/**
 * @summary A response of the RPC protocol when the operation failed.
 * @internal
 */
export interface IRpcErrorResponse {
  /** @summary The protocol marker: always `1`. */
  rpc: 1;
  /** @summary The kind of message: a response. */
  k: 'res';
  /** @summary The number of the request that this response answers. */
  id: number;
  /** @summary `false`: the operation failed. */
  ok: false;
  /** @summary The error, in a form that can cross a realm. */
  error: ISerializedError;
}
/**
 * @summary A one-way note of the RPC protocol. It gets no response.
 * @internal
 */
export interface IRpcNote {
  /** @summary The protocol marker: always `1`. */
  rpc: 1;
  /** @summary The kind of message: a one-way note. */
  k: 'note';
  /** @summary The name of the operation. */
  op: string;
  /** @summary The argument of the operation. It must be structured-cloneable. */
  data: unknown;
}

/**
 * @summary The messages of the protocol.
 * @internal
 */
export type TRpcMessage = IRpcRequest | IRpcOkResponse | IRpcErrorResponse | IRpcNote;

/**
 * @summary Handles an incoming envelope; the return value is the reply to a request.
 * @description `expectsReply` is `true` for requests and `false` for one-way
 * envelopes, whose return value is ignored.
 *
 * @example
 * Answering requests and ignoring the rest
 * ```ts
 * const handler: TEnvelopeHandler = (envelope, expectsReply) =>
 *   expectsReply ? answer(envelope) : record(envelope);
 * ```
 *
 * @public
 */
export type TEnvelopeHandler = (envelope: IPacketEnvelope, expectsReply: boolean) => unknown;

/**
 * @summary Options of one request through a transport.
 * @public
 */
export interface ITransportRequestOptions {
  /**
   * @summary How long to wait for the reply, in milliseconds.
   * @description Only the port transports use it.
   */
  timeoutMs?: number;
}

/**
 * @summary One side of a link between realms.
 *
 * @description
 * `send` delivers an envelope without waiting; `request` delivers one and
 * resolves with the other side's reply; `onEnvelope` sets the single active
 * handler for incoming envelopes; `close` closes this side, rejecting pending
 * requests. Envelopes are copied across the link, never shared.
 *
 * Routers use transports to reach subsystems in other realms (workers, other
 * tabs, other subdomains, the server).
 *
 * @example
 * Example 1: A request with a timeout
 * ```ts
 * const reply = await transport.request<{ ok: boolean }>(envelope, { timeoutMs: 2_000 });
 * ```
 *
 * @example
 * Example 2: Handling incoming envelopes
 * ```ts
 * const stop = transport.onEnvelope((envelope) => kernel.deliver(envelope));
 * ```
 *
 * @public
 */
export interface ITransport {
  /**
   * @summary Delivers an envelope without waiting for a reply.
   * @param {IPacketEnvelope} envelope The envelope.
   */
  send(envelope: IPacketEnvelope): void;
  /**
   * @summary Delivers an envelope and resolves with the other side's reply.
   * @template R The reply type.
   * @param {IPacketEnvelope} envelope The envelope.
   * @param {ITransportRequestOptions} [options] Additional request options
   * @returns {Promise<R>} The reply.
   */
  request<R = unknown>(envelope: IPacketEnvelope, options?: ITransportRequestOptions): Promise<R>;
  /**
   * @summary Sets the handler for incoming envelopes. Only one handler is active.
   * @param {TEnvelopeHandler} handler The handler.
   * @returns {() => void} Removes the handler, if it is still the active one.
   */
  onEnvelope(handler: TEnvelopeHandler): () => void;
  /**
   * @summary Closes this side of the transport.
   * @description Pending requests reject with `RpcClosedError`.
   * @example
   * Closing at teardown
   * ```ts
   * return () => transport.close();
   * ```
   */
  close(): void;
}

/**
 * @summary An error as it crosses a port: its name, message and stack.
 *
 * @example
 * Example 1: What a handler's TypeError becomes
 * ```ts
 * // { name: 'TypeError', message: 'bad input', stack: '...' }
 * ```
 *
 * @example
 * Example 2: A thrown string
 * ```ts
 * serializeError('nope'); // { name: 'Error', message: 'nope' }
 * ```
 *
 * @public
 */
export interface ISerializedError {
  /**
   * @summary The `name` of the error, for example `TypeError`.
   */
  readonly name: string;
  /**
   * @summary The message of the error.
   */
  readonly message: string;
  /**
   * @summary The stack of the error, when the other side had one.
   */
  readonly stack?: string;
}
