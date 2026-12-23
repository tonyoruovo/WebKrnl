import type { TScope } from '../scope/scope.types';

import type { IMPORTANCES, LOG_LEVELS } from './packet.const';

/**
 * @summary Scheduling priority of a packet.
 * @description
 * `CRITICAL` packets pass while the platform is `BUSY`; the Queue (M3) holds
 * or rejects `LOW` and `MEDIUM` ones then. Independent of a fingerprint's
 * {@linkcode TLogLevel}.
 *
 * @see {@linkcode TImportance}
 * @public
 */
export type TImportance = (typeof IMPORTANCES)[number];
/**
 * @summary Log level of a fingerprint.
 * @public
 */
export type TLogLevel = (typeof LOG_LEVELS)[number];

/**
 * @summary The callbacks kept for one pending request.
 *
 * @description
 * `onComplete` receives the reply, `onError` receives the failure, and the
 * optional `onLog` receives the reply's final {@linkcode IFingerprintTrail},
 * on completion and on error alike.
 *
 * @example
 * Example 1: Wiring a promise
 * ```ts
 * new Promise((onComplete, onError) => registry.register(id, { onComplete, onError }));
 * ```
 *
 * @example
 * Example 2: Logging the trail
 * ```ts
 * registry.register(id, { onComplete, onError, onLog: (trail) => logger.trace(trail) });
 * ```
 *
 * @template R The reply type.
 * @public
 */
export interface IPendingCallbacks<R = unknown> {
  /**
   * @summary Receives the reply of a request.
   * @example
   * Resolving a promise
   * ```ts
   * registry.register(id, { onComplete: resolve, onError: reject });
   * ```
   * @param {R} result The reply.
   */
  onComplete(result: R): void;
  /**
   * @summary Receives the failure of a request.
   * @description The registry calls it for a remote error, a timeout, or when it closes.
   * @example
   * Logging the failure
   * ```ts
   * onError: (error) => console.warn('Request failed:', error.message),
   * ```
   * @param {Error} error The failure.
   */
  onError(error: Error): void;
  /**
   * @summary Receives the final fingerprint trail, after completion and after an error.
   */
  onLog?: (trail: IFingerprintTrail) => void;
}

/**
 * @summary One recorded action in a packet's history.
 *
 * @description
 * Records what happened (`actionName`), when (`timestamp`), who acted
 * (`subsystemId`, and the feature or worker as `componentId`), and how serious
 * it was (`level`). `counter` collapses repeated identical actions and
 * `message` adds free text.
 *
 * Every hop a packet takes appends one, so the trail explains a packet's path
 * from its sender to its sink. The Logger joins trails by trace id.
 *
 * @example
 * Example 1: The fingerprint a port adds when a feature sends
 * ```ts
 * // { actionName: 'sent', subsystemId: 'storage', componentId: 'idb', level: 'INFO', ... }
 * ```
 *
 * @example
 * Example 2: Recording a retry
 * ```ts
 * packet.stamp(makeFingerprint('queue', 'retried', { counter: 2, level: 'WARN' }));
 * ```
 *
 * @public
 * @see {@linkcode makeFingerprint}
 */
export interface IFingerprint {
  /**
   * @summary The name of the action, for example `sent`, `delivered` or `failed`.
   * @description The platform uses a small set of names: `sent`, `enqueued`,
   * `dispatched`, `delivered`, `completed`, `failed`, `retry-scheduled`,
   * `dead-lettered`, `rejected`, `fanned-out` and `relayed`. Subsystems can add their own.
   */
  readonly actionName: string;
  /**
   * @summary The JavaScript type of the value that the action used.
   * @description The value is the result of `typeof`, or `'undefined'` when no value applies.
   */
  readonly valueType: string;
  /**
   * @summary The time of the action, in Unix milliseconds.
   */
  readonly timestamp: number;
  /**
   * @summary The id of the subsystem that did the action.
   */
  readonly subsystemId: string;
  /**
   * @summary The feature, worker or state key that did the action, or `null`.
   * @description For example, `idb` when the `storage/idb` feature sends a packet.
   */
  readonly componentId: string | null;
  /**
   * @summary The number of times that the same action occurred, or `null`.
   * @description The Queue sets it on `retry-scheduled` to show the attempt number.
   */
  readonly counter: number | null;
  /**
   * @summary The severity of the action.
   * @description `WARN` and higher show a problem. The Logger uses the level to filter.
   */
  readonly level: TLogLevel;
  /**
   * @summary Free text about the action, or `null`.
   * @description Failures put the error message here.
   */
  readonly message: string | null;
}

/**
 * @summary A bounded fingerprint trail (ARCHITECTURE §9.3).
 *
 * @description
 * `entries` holds the first `head` and the last `tail` fingerprints, in order;
 * `dropped` counts the ones removed between them. Keeping both ends means the
 * origin and the outcome of a long chain are never lost.
 *
 * @example
 * Example 1: A short trail
 * ```ts
 * // { entries: [sent, delivered], dropped: 0 }
 * ```
 *
 * @example
 * Example 2: A long trail that was trimmed
 * ```ts
 * // { entries: [16 oldest ..., 48 newest ...], dropped: 7 }
 * ```
 *
 * @public
 * @see {@linkcode appendFingerprint}
 */
export interface IFingerprintTrail {
  /**
   * @summary The kept fingerprints, oldest first.
   * @description The list holds the first `head` entries and the last `tail`
   * entries of the trail. The entries between the two parts are removed.
   */
  readonly entries: readonly IFingerprint[];
  /**
   * @summary The number of entries removed between the head and the tail.
   * @description A value of `0` means that the trail is complete.
   */
  readonly dropped: number;
}

/**
 * @summary How many fingerprints a trail keeps at each end.
 *
 * @example
 * Tight limits for a high-volume event
 * ```ts
 * packet.stamp(fingerprint, { head: 4, tail: 8 });
 * ```
 *
 * @public
 */
export interface ITrailLimits {
  /**
   * @summary The number of entries to keep from the start of the trail.
   * @description These entries show where the packet came from. The default is 16.
   */
  readonly head: number;
  /**
   * @summary The number of entries to keep from the end of the trail.
   * @description These entries show the last steps and the result. The default is 48.
   */
  readonly tail: number;
}

/**
 * @summary Routing and tracing metadata of a packet.
 *
 * @description
 * Identifies the packet (`messageId`), its route (`source`, `target`,
 * `scope`), its timing (`timestamp`, `ttl`), and its place in a trace
 * (`traceId`, `spanId`, `parentSpanId`). `correlationId` links a request to
 * its reply, `orderingKey` orders related packets, and `authToken` carries an
 * elevation token for protected requests.
 *
 * The kernel fills it in from an {@linkcode IOutgoingPacket}; routers and
 * transports read it to deliver the packet.
 *
 * @example
 * Example 1: A request's metadata
 * ```ts
 * // { messageId: 'm1', source: 'auth', target: 'storage', scope: 'window',
 * //   timestamp: 1700000000000, correlationId: 'c1', traceId: 't1', spanId: 's1' }
 * ```
 *
 * @example
 * Example 2: Rejecting expired packets
 * ```ts
 * const { timestamp, ttl } = envelope.metadata;
 * if (ttl !== undefined && Date.now() > timestamp + ttl) drop(envelope);
 * ```
 *
 * @public
 */
export interface IPacketMetadata {
  /**
   * @summary The unique id of this packet.
   * @description Receivers use it to drop a packet that arrives two times.
   */
  readonly messageId: string;
  /**
   * @summary The id of the subsystem that sent the packet.
   * @description A feature sends with the id of its parent subsystem.
   */
  readonly source: string;
  /**
   * @summary The id of the target subsystem, or `null` for a broadcast.
   */
  readonly target: string | null;
  /**
   * @summary The scope of the packet.
   * @description For a broadcast, the scope sets how far the packet goes
   * (ARCHITECTURE §11.2). A broadcast always has the scope of its sender.
   */
  readonly scope: TScope;
  /**
   * @summary The time when the sender made the packet, in Unix milliseconds.
   */
  readonly timestamp: number;
  /**
   * @summary The time to live, in milliseconds.
   * @description When `timestamp + ttl` is in the past, the kernel and the
   * Queue do not deliver the packet. Without a value, the packet does not expire.
   */
  readonly ttl?: number;
  /**
   * @summary The id that links a reply to its request.
   */
  readonly correlationId?: string;
  /**
   * @summary The id of the trace: one value for all packets of one causal chain.
   * @description The value stays the same across tabs and devices, so the
   * Logger can join the trails of one chain (ARCHITECTURE §9.4).
   */
  readonly traceId: string;
  /**
   * @summary The id of this packet's span in the trace.
   */
  readonly spanId: string;
  /**
   * @summary The id of the span that caused this packet.
   * @description It is absent on the first packet of a trace.
   */
  readonly parentSpanId?: string;
  /**
   * @summary A key that keeps related packets in order.
   * @description The Queue delivers packets with the same key one at a time, in the order that they arrived.
   */
  readonly orderingKey?: string;
  /**
   * @summary An elevation token for a protected request.
   * @description The wire protocol refuses a broadcast that has a token.
   */
  readonly authToken?: string;
}

/**
 * @summary The serializable form of a packet.
 *
 * @description
 * Everything a packet carries: `eventId` and `actionName` (what it is about),
 * the `payload`, its `importance`, its {@linkcode IPacketMetadata}, and its
 * {@linkcode IFingerprintTrail}. Every field survives `structuredClone` and,
 * for Global packets, JSON.
 *
 * Envelopes are what crosses boundaries: routers, transports and the wire
 * protocol all move envelopes. Inside a realm, a receiver gets a
 * {@linkcode Packet} instead, which enforces the read-once rule.
 *
 * @example
 * Example 1: Building one
 * ```ts
 * const envelope = createEnvelope(
 *   { eventId: 'storage:put', payload: { key: 'a' }, target: 'storage' },
 *   { source: 'auth', scope: 'window' },
 * );
 * ```
 *
 * @example
 * Example 2: Sending it over a transport
 * ```ts
 * const reply = await transport.request(envelope);
 * ```
 *
 * @template TPayload The payload type.
 * @public
 */
export interface IPacketEnvelope<TPayload = unknown> {
  /**
   * @summary The stable id of the event, for example `storage:put`.
   * @description Subscribers list event ids in `subscribes`. Access control in
   * the NotificationCenter also uses the event id.
   */
  readonly eventId: string;
  /**
   * @summary A name of the action for logs.
   * @description The default is the event id.
   */
  readonly actionName: string;
  /**
   * @summary The data of the packet.
   * @description The value must be structured-cloneable. Global packets must also be JSON values.
   */
  readonly payload: TPayload;
  /**
   * @summary The scheduling priority of the packet.
   */
  readonly importance: TImportance;
  /**
   * @summary The routing and tracing data of the packet.
   */
  readonly metadata: IPacketMetadata;
  /**
   * @summary The bounded history of the packet.
   */
  readonly fingerprints: IFingerprintTrail;
}

/**
 * @summary An envelope without its payload: what a {@linkcode Packet} exposes freely.
 *
 * @example
 * Passing the header on to continue a trace
 * ```ts
 * ctx.port.send({ eventId: 'audit', payload: null, causedBy: packet.header });
 * ```
 *
 * @public
 */
export type TPacketHeader = Omit<IPacketEnvelope, 'payload'>;

/**
 * @summary What a sender provides; the kernel fills in ids, source, scope and time.
 *
 * @description
 * Only `eventId` and `payload` are required. Add `target` for a 1-to-1
 * request (omit it for a broadcast), `importance` to change scheduling, `ttl`
 * to drop stale packets, `orderingKey` to keep related packets in order,
 * `authToken` for protected requests, and `causedBy` to continue the trace of
 * the packet being handled.
 *
 * It is the argument of `ctx.port.send` and `ctx.port.request`.
 *
 * @example
 * Example 1: A broadcast
 * ```ts
 * await ctx.port.send({ eventId: 'settings:changed', payload: { theme: 'dark' } });
 * ```
 *
 * @example
 * Example 2: A time-limited, high-priority request
 * ```ts
 * await ctx.port.request({
 *   eventId: 'auth:refresh',
 *   payload: null,
 *   target: 'auth',
 *   importance: 'HIGH',
 *   ttl: 5_000,
 * });
 * ```
 *
 * @template TPayload The payload type.
 * @public
 */
export interface IOutgoingPacket<TPayload = unknown> {
  /**
   * @summary The stable id of the event, for example `storage:put`.
   */
  readonly eventId: string;
  /**
   * @summary The data of the packet.
   * @description The value must be structured-cloneable.
   */
  readonly payload: TPayload;
  /**
   * @summary A name of the action for logs.
   * @description The default is `eventId`.
   */
  readonly actionName?: string;
  /**
   * @summary The scheduling priority.
   * @description The default is `MEDIUM`. Use `CRITICAL` only for packets that
   * must pass while the platform is `BUSY`.
   */
  readonly importance?: TImportance;
  /**
   * @summary The id of the target subsystem.
   * @description Leave it out to send a broadcast.
   */
  readonly target?: string;
  /**
   * @summary The time to live, in milliseconds.
   * @description The packet is not delivered after this time.
   */
  readonly ttl?: number;
  /**
   * @summary A key that keeps related packets in order.
   */
  readonly orderingKey?: string;
  /**
   * @summary An elevation token for a protected request.
   * @description Do not set it on a broadcast.
   */
  readonly authToken?: string;
  /**
   * @summary The header of the packet that caused this one.
   * @description The new packet continues the trace of that packet: it gets the
   * same `traceId`, and its `parentSpanId` is the `spanId` of that packet.
   */
  readonly causedBy?: TPacketHeader;
}

/**
 * @summary How a unit sends packets. Features use their parent subsystem's port.
 *
 * @description
 * `send` routes a broadcast (no `target`) or a fire-and-forget packet, and
 * resolves once it has been routed. `request` sends a 1-to-1 packet and
 * resolves with the target's reply. The kernel fills in the envelope (ids,
 * source, scope, time, trace) and stamps a `sent` fingerprint.
 *
 * Every running unit gets one as `ctx.port`. A feature's packets carry its
 * parent's identity, with the feature recorded as the fingerprint's
 * `componentId`.
 *
 * @example
 * Example 1: A broadcast
 * ```ts
 * await ctx.port.send({ eventId: 'consent:changed', payload: { analytics: true } });
 * ```
 *
 * @example
 * Example 2: A request with a typed reply
 * ```ts
 * const user = await ctx.port.request<{ id: string }>({
 *   eventId: 'auth:whoami',
 *   payload: null,
 *   target: 'auth',
 * });
 * ```
 *
 * @public
 */
export interface IPacketPort {
  /**
   * @summary Sends a broadcast (no `target`) or a packet that needs no reply.
   * @description The promise resolves after the router delivered the packet.
   * It rejects when the Queue refuses the packet or the delivery fails.
   * @example
   * Announcing a change
   * ```ts
   * await ctx.port.send({ eventId: 'settings:changed', payload: { theme: 'dark' } });
   * ```
   * @template P The payload type.
   * @param {IOutgoingPacket<P>} packet The packet.
   * @returns {Promise<void>} Resolves after the delivery.
   * @throws {ScopeViolationError} When a broadcast does not have the scope of its sender.
   */
  send<P>(packet: IOutgoingPacket<P>): Promise<void>;
  /**
   * @summary Sends a 1-to-1 request and resolves with the reply.
   * @description The reply is the value that the `receive` handler of the target returns.
   * @example
   * Asking another subsystem for data
   * ```ts
   * const user = await ctx.port.request<{ id: string }>({ eventId: 'auth:whoami', payload: null, target: 'auth' });
   * ```
   * @template R The reply type.
   * @template P The payload type.
   * @param {IOutgoingPacket<P>} packet The packet, with its `target`.
   * @returns {Promise<R>} The reply of the target.
   * @throws {UnitUnavailableError} When the target cannot receive the packet.
   */
  request<R = unknown, P = unknown>(
    packet: IOutgoingPacket<P> & { readonly target: string },
  ): Promise<R>;
}
