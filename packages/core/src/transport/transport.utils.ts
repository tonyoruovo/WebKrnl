import type { IPacketEnvelope } from '../packet';

import { RpcEndpoint } from './transport';
import { RpcClosedError, type SerializedError } from './transport.error';
import type { IDeduplicator, IPortLike, ITransport, TEnvelopeHandler } from './transport.types';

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
  endpoint.handle('envelope', (envelope) => {
    if (!handler) throw new Error('No envelope handler on the receiving side.');
    return handler(envelope as IPacketEnvelope, true);
  });
  endpoint.onNote('envelope', (envelope) => void handler?.(envelope as IPacketEnvelope, false));
  return {
    send: (envelope) => endpoint.notify('envelope', envelope),
    request: (envelope, options) => endpoint.request('envelope', envelope, options),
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

  const make = (self: Side): ITransport => {
    const deliver = async (envelope: IPacketEnvelope, expectsReply: boolean) => {
      if (self.closed || self.peer!.closed) throw new RpcClosedError('The transport is closed.');
      const copy = structuredClone(envelope);
      await Promise.resolve();
      const handler = self.peer!.handler;
      if (!handler) throw new Error('No envelope handler on the receiving side.');
      return structuredClone(await handler(copy, expectsReply));
    };
    return {
      send(envelope) {
        deliver(envelope, false).catch(() => {});
      },
      request: (envelope) => deliver(envelope, true) as Promise<never>,
      onEnvelope(handler) {
        self.handler = handler;
        return () => {
          if (self.handler === handler) self.handler = null;
        };
      },
      close() {
        self.closed = true;
      },
    };
  };
  return [make(a), make(b)];
}
/**
 * @summary Converts any thrown value to a cloneable {@linkcode SerializedError}.
 *
 * @example
 * Example 1: An Error
 * ```ts
 * serializeError(new TypeError('bad')); // { name: 'TypeError', message: 'bad', stack: '...' }
 * ```
 *
 * @example
 * Example 2: Anything else
 * ```ts
 * serializeError(42); // { name: 'Error', message: '42' }
 * ```
 *
 * @param {unknown} error The thrown value.
 * @returns {SerializedError} Its name, message and stack.
 *
 * @public
 */
export function serializeError(error: unknown): SerializedError {
  if (error instanceof Error) {
    return { name: error.name, message: error.message, stack: error.stack };
  }
  return { name: 'Error', message: String(error) };
}

/**
 * @summary Creates a {@linkcode IDeduplicator} that remembers the last `capacity` ids.
 *
 * @example
 * Example 1: In a receiver
 * ```ts
 * const dedupe = createDeduplicator(1000);
 * transport.onEnvelope((e) => { if (!dedupe.seen(e.metadata.messageId)) ingest(e); });
 * ```
 *
 * @example
 * Example 2: Sized for a burst
 * ```ts
 * createDeduplicator(10_000);
 * ```
 *
 * @param {number} capacity The most ids remembered; at least 1.
 * @returns {IDeduplicator} The deduplicator.
 * @throws {RangeError} When `capacity` is below 1.
 *
 * @public
 */
export function createDeduplicator(capacity: number): IDeduplicator {
  if (capacity < 1) throw new RangeError('IDeduplicator capacity must be at least 1.');
  const ids = new Set<string>();
  return {
    capacity,
    seen(id) {
      if (ids.has(id)) return true;
      ids.add(id);
      if (ids.size > capacity) ids.delete(ids.values().next().value!);
      return false;
    },
  };
}
