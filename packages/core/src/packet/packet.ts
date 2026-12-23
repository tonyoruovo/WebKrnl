/**
 * @fileoverview
 * @summary Packets: serializable envelopes, read-once payloads and bounded fingerprint trails.
 * @description
 * Implements docs/ARCHITECTURE.md §9.
 *
 * ```text
 *   IPacketEnvelope (serializable: crosses channels, workers, tabs and the network)
 *   +-- eventId, actionName, importance
 *   +-- metadata      ids, source and target, scope, trace ids, ttl, ...
 *   +-- fingerprints  bounded trail: first `head` + last `tail` entries, plus a dropped count
 *   +-- payload
 *
 *   Packet (in-realm): the envelope's header, plus a payload readable once (take())
 *   ```
 *
 * Senders describe a packet as an {@linkcode IOutgoingPacket}; the kernel turns
 * it into a {@linkcode IPacketEnvelope} with {@linkcode createEnvelope}, and a
 * receiver gets it as a {@linkcode Packet}. Callbacks never travel with an
 * envelope: replies are matched by correlation id (see `correlation.ts`).
 *
 * @example
 * Receiving a packet in a subsystem
 * ```ts
 * defineSubsystem({
 *   id: 'storage',
 *   scope: 'tab',
 *   kind: 'featurized',
 *   state: { initial: {} },
 *   receive: (packet) => {
 *     const { key, value } = packet.take() as { key: string; value: unknown };
 *     return write(key, value);
 *   },
 *   control: () => ({ commands: {}, views: {} }),
 * });
 * ```
 *
 * @example
 * Continuing a trace from a received packet
 * ```ts
 * receive: (packet, ctx) =>
 *   ctx.port.request({ eventId: 'logger:write', payload: 'stored', target: 'logger', causedBy: packet.header }),
 * ```
 *
 * @throws {PayloadConsumedError} From {@linkcode Packet.take} and {@linkcode Packet.forward} on a second read.
 * @author MathAid
 */

import { rethrowLater } from '../shared/shared.io';

import { PayloadConsumedError, DuplicateCorrelationError } from './packet.error';
import type {
  IFingerprint,
  IFingerprintTrail,
  IPacketEnvelope,
  IPendingCallbacks,
  ITrailLimits,
  TPacketHeader,
} from './packet.types';
import { appendFingerprint } from './packet.utils';

/**
 * @summary An in-realm packet: the envelope's header, plus a payload readable once.
 *
 * @description
 * Wraps a {@linkcode IPacketEnvelope}. `header` exposes everything except the
 * payload; `take()` returns the payload once; `forward()` hands the whole
 * envelope on, which also counts as the read; `stamp()` appends a fingerprint.
 *
 * It implements the read-once rule (ARCHITECTURE §9.2, amendment A7). With
 * `clone: true`, used for one packet per broadcast subscriber, `take()` clones
 * the payload lazily, so subscribers cannot affect each other and a subscriber
 * that never reads the payload costs nothing.
 *
 * @example
 * Example 1: Reading a request's payload
 * ```ts
 * receive: (packet) => {
 *   const { key } = packet.take() as { key: string };
 *   return read(key);
 * },
 * ```
 *
 * @example
 * Example 2: A second read throws
 * ```ts
 * const packet = new Packet(envelope);
 * packet.take();
 * packet.take(); // throws PayloadConsumedError
 * ```
 *
 * @example
 * Example 3: A router passing a packet on
 * ```ts
 * packet.stamp(makeFingerprint('queue', 'dispatched'));
 * await transport.request(packet.forward());
 * ```
 *
 * @template P The payload type.
 * @public
 */
export class Packet<P = unknown> {
  #header: TPacketHeader;
  readonly #payload: P;
  readonly #clone: boolean;
  #consumed = false;

  /**
   * @summary Wraps an envelope.
   * @param {IPacketEnvelope<P>} envelope The envelope to wrap.
   * @param {object} [options] Set `clone: true` to make `take()` return a structured clone.
   */
  constructor(envelope: IPacketEnvelope<P>, options: { readonly clone?: boolean } = {}) {
    const { payload, ...header } = envelope;
    this.#header = header;
    this.#payload = payload;
    this.#clone = options.clone ?? false;
  }

  /**
   * @summary All parts of the envelope except the payload.
   * @description The header includes the current fingerprint trail, so it
   * changes after each `stamp`. Reading the header does not count as a read of
   * the payload.
   * @example
   * Continuing the trace of the packet in hand
   * ```ts
   * await ctx.port.send({ eventId: 'audit:read', payload: null, causedBy: packet.header });
   * ```
   * @returns {TPacketHeader} The header.
   */
  get header(): TPacketHeader {
    return this.#header;
  }

  /**
   * @summary Tells if the payload was read, with `take` or `forward`.
   * @example
   * Reading the payload only when nobody did
   * ```ts
   * if (!packet.consumed) use(packet.take());
   * ```
   * @returns {boolean} `true` after the read.
   */
  get consumed(): boolean {
    return this.#consumed;
  }

  /**
   * @summary Returns the payload. You can read it one time only.
   * @description When the packet was made with `clone: true`, each call
   * returns a structured clone, so a subscriber cannot change the payload of
   * another subscriber.
   * @example
   * Example 1: Reading a request
   * ```ts
   * const { key } = packet.take() as { key: string };
   * ```
   * @example
   * Example 2: A second read throws
   * ```ts
   * packet.take();
   * packet.take(); // PayloadConsumedError
   * ```
   * @returns {P} The payload, or a clone of it.
   * @throws {PayloadConsumedError} When the payload was already read.
   */
  take(): P {
    this.#consume();
    return this.#clone ? structuredClone(this.#payload) : this.#payload;
  }

  /**
   * @summary Adds a fingerprint to the trail of this packet.
   * @description The trail keeps its head and its tail (see {@linkcode appendFingerprint}).
   * Stamping does not read the payload.
   * @example
   * Recording a step in a receiver
   * ```ts
   * packet.stamp(makeFingerprint('storage', 'written', { componentId: 'idb' }));
   * ```
   * @param {IFingerprint} fingerprint The new entry.
   * @param {ITrailLimits} [limits] The trail limits. The default is {@linkcode DEFAULT_TRAIL_LIMITS}.
   */
  stamp(fingerprint: IFingerprint, limits?: ITrailLimits): void {
    this.#header = {
      ...this.#header,
      fingerprints: appendFingerprint(this.#header.fingerprints, fingerprint, limits),
    };
  }

  /**
   * @summary Returns the full envelope, to send it to a transport or to the next hop.
   * @description Forwarding counts as the read of the payload. After it,
   * `take` and `forward` throw.
   * @example
   * A router that passes the packet on
   * ```ts
   * packet.stamp(makeFingerprint('queue', 'dispatched'));
   * await transport.request(packet.forward());
   * ```
   * @returns {IPacketEnvelope<P>} The envelope, with the current trail.
   * @throws {PayloadConsumedError} When the payload was already read.
   */
  forward(): IPacketEnvelope<P> {
    this.#consume();
    return { ...this.#header, payload: this.#payload };
  }

  /**
   * @summary Marks the payload as read.
   * @throws {PayloadConsumedError} When it was already read.
   * @internal
   */
  #consume(): void {
    if (this.#consumed) throw new PayloadConsumedError(this.#header.metadata.messageId);
    this.#consumed = true;
  }
}

/**
 * @summary A registry of pending requests, keyed by correlation id.
 *
 * @description
 * Stores {@linkcode IPendingCallbacks} per correlation id and settles each
 * entry exactly once: `resolve` and `reject` remove the entry before calling
 * it, and unknown ids are ignored. A callback that throws never breaks the
 * caller (a transport's message loop): its error goes to `onUnhandled`,
 * which by default rethrows it asynchronously.
 *
 * Transports and routers that carry requests across realms use it. Code that
 * only uses `ctx.port.request` never sees it.
 *
 * @example
 * Example 1: Register, send, settle
 * ```ts
 * const registry = new CorrelationRegistry();
 * registry.register(id, { onComplete: resolve, onError: reject });
 * port.postMessage(envelope);
 * // later, when the reply arrives:
 * registry.resolve(reply.metadata.correlationId, reply.payload, reply.fingerprints);
 * ```
 *
 * @example
 * Example 2: Reporting callback bugs to a logger instead of rethrowing
 * ```ts
 * const registry = new CorrelationRegistry((error, id) => logger.error(`callback ${id}`, error));
 * ```
 *
 * @public
 */
export class CorrelationRegistry {
  // The result type is erased once registered.
  readonly #pending = new Map<string, IPendingCallbacks<never>>();

  /**
   * @summary Creates an empty registry.
   * @param {(error: unknown, id: string) => void} [onUnhandled] Receives errors thrown by callbacks.
   * Defaults to rethrowing them asynchronously.
   */
  constructor(private readonly onUnhandled: (error: unknown, id: string) => void = rethrowLater) {}

  /**
   * @summary How many requests are pending.
   * @returns {number} The count.
   */
  get size(): number {
    return this.#pending.size;
  }

  /**
   * @summary Stores the callbacks for `id`.
   * @template R The reply type.
   * @param {string} id The correlation id the reply will carry.
   * @param {IPendingCallbacks<R>} callbacks The callbacks to settle.
   * @throws {DuplicateCorrelationError} When `id` is already pending: ids must be unique.
   */
  register<R>(id: string, callbacks: IPendingCallbacks<R>): void {
    if (this.#pending.has(id))
      throw new DuplicateCorrelationError(`Correlation id ${id} is already pending.`);
    this.#pending.set(id, callbacks as IPendingCallbacks<never>);
  }

  /**
   * @summary Tells whether `id` is pending.
   * @param {string} id The correlation id.
   * @returns {boolean} `true` while the request is unsettled.
   */
  has(id: string): boolean {
    return this.#pending.has(id);
  }

  /**
   * @summary Completes the request `id`. Unknown ids are ignored.
   * @template R The reply type.
   * @param {string} id The correlation id.
   * @param {R} result The reply.
   * @param {IFingerprintTrail} [trail] The reply's trail, passed to `onLog`.
   */
  resolve<R>(id: string, result: R, trail?: IFingerprintTrail): void {
    const callbacks = this.#take(id);
    if (!callbacks) return;
    this.#run(id, () => (callbacks.onComplete as (r: R) => void)(result));
    if (trail) this.#run(id, () => callbacks.onLog?.(trail));
  }

  /**
   * @summary Fails the request `id`. Unknown ids are ignored.
   * @param {string} id The correlation id.
   * @param {Error} error The failure.
   * @param {IFingerprintTrail} [trail] The trail, passed to `onLog`.
   */
  reject(id: string, error: Error, trail?: IFingerprintTrail): void {
    const callbacks = this.#take(id);
    if (!callbacks) return;
    this.#run(id, () => callbacks.onError(error));
    if (trail) this.#run(id, () => callbacks.onLog?.(trail));
  }

  /**
   * @summary Fails every pending request, for example when the transport closes.
   * @param {Error} error The error each pending request receives.
   */
  rejectAll(error: Error): void {
    for (const id of [...this.#pending.keys()]) this.reject(id, error);
  }

  /**
   * @summary Removes and returns the callbacks for `id`.
   * @internal
   */
  #take(id: string): IPendingCallbacks<never> | undefined {
    const callbacks = this.#pending.get(id);
    this.#pending.delete(id);
    return callbacks;
  }

  /**
   * @summary Runs a callback, sending what it throws to `onUnhandled`.
   * @internal
   */
  #run(id: string, callback: () => void): void {
    try {
      callback();
    } catch (error) {
      this.onUnhandled(error, id);
    }
  }
}
