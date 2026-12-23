/**
 * @fileoverview
 * @summary The types of `@webkrnl/notification`.
 * @author MathAid
 */

import type {
  IFingerprintTrail,
  IPacketEnvelope,
  IScopeRelay,
  ISubsystemDefinition,
  IUnitDefinition,
  IView,
  Kernel,
  TCircuitStatus,
  TPacketHeader,
  TScope,
} from '@webkrnl/core';

import type { DELIVERY_OUTCOMES, BROADCAST_OUTCOMES } from './notification.const';

/**
 * @summary One subscriber's breaker.
 *
 * @example
 * Example 1: A healthy subscriber
 * ```ts
 * // { status: 'closed', failures: 0, openedAt: null }
 * ```
 *
 * @example
 * Example 2: A subscriber taken out of rotation
 * ```ts
 * // { status: 'open', failures: 3, openedAt: 1700000000000 }
 * ```
 *
 * @public
 */
export interface ICircuitState {
  /**
   * @summary The status of the breaker: `closed`, `open` or `half-open` ({@linkcode TCircuitStatus} of `@webkrnl/core`).
   */
  readonly status: TCircuitStatus;
  /**
   * @summary The number of failures in a row.
   * @description A success sets it back to 0.
   */
  readonly failures: number;
  /**
   * @summary The time when the breaker last opened, in Unix milliseconds, or `null`.
   */
  readonly openedAt: number | null;
}

/**
 * @summary A registered event, with its access control.
 *
 * @description
 * `eventId` names the event. `publishers` lists the subsystems allowed to
 * broadcast it, and `subscribers` those allowed to receive it; leaving a list
 * out allows everyone. `description` documents the event.
 *
 * Register events up front (`events` option) or later (`registerEvent`).
 * With `strict: true`, unregistered events are refused.
 *
 * @example
 * Example 1: Only Auth may announce a login
 * ```ts
 * const login: IEventDefinition = { eventId: 'auth:login', publishers: ['auth'] };
 * ```
 *
 * @example
 * Example 2: Only consented analytics may hear page views
 * ```ts
 * const pageView: IEventDefinition = { eventId: 'ui:page-view', subscribers: ['analytics', 'app'] };
 * ```
 *
 * @public
 */
export interface IEventDefinition {
  /**
   * @summary The id of the event, for example `auth:login`.
   */
  readonly eventId: string;
  /**
   * @summary A text that tells what the event means.
   */
  readonly description?: string;
  /**
   * @summary The ids of the subsystems that can broadcast the event.
   * @description Without the list, any subsystem can broadcast it. A
   * broadcast from another subsystem fails with {@linkcode BroadcastRejectedError}.
   */
  readonly publishers?: readonly string[];
  /**
   * @summary The names of the subscribers that can receive the event.
   * @description Without the list, any subscriber receives it. A name is a
   * subsystem id or the `subscriber` of a programmatic subscription.
   */
  readonly subscribers?: readonly string[];
}

/**
 * @summary A programmatic subscriber: receives a copy of the payload and the packet's header.
 * @description It may be async. What it throws is recorded as a failed delivery.
 * @public
 */
export type TEventListener = (payload: unknown, header: TPacketHeader) => void | Promise<void>;

/**
 * @summary Options for a programmatic subscription.
 *
 * @description
 * `subscriber` names it for access control and history (default `'app'`).
 * `priority` orders deliveries, higher first (default `0`, the same as
 * subsystem subscribers). `filter` skips payloads it returns `false` for.
 * `maxExecutions` removes the subscription after that many deliveries.
 *
 * @example
 * Example 1: A one-off subscription
 * ```ts
 * subscribe('sync:done', resolve, { maxExecutions: 1 });
 * ```
 *
 * @example
 * Example 2: Only large uploads, before anyone else
 * ```ts
 * subscribe('storage:changed', onBig, { priority: 10, filter: (p) => (p as { size: number }).size > 1e6 });
 * ```
 *
 * @public
 */
export interface ISubscriptionOptions {
  /**
   * @summary The name of the subscriber, for access control and history.
   * @description The default is `'app'`.
   */
  readonly subscriber?: string;
  /**
   * @summary The delivery order: a higher priority receives the broadcast first.
   * @description The default is 0, the same as subsystem subscribers.
   */
  readonly priority?: number;
  /**
   * @summary Skips the payloads for which it returns `false`.
   * @description A skipped delivery shows as `skipped` with the reason `filtered`.
   */
  readonly filter?: (payload: unknown) => boolean;
  /**
   * @summary The number of deliveries after which the subscription removes itself.
   * @description Without it, the subscription stays until you call its unsubscribe function.
   */
  readonly maxExecutions?: number;
}

/**
 * @summary What happened to one delivery.
 * @public
 */
export type TDeliveryOutcome = (typeof DELIVERY_OUTCOMES)[number];

/**
 * @summary What happened to one delivery of a broadcast.
 *
 * @example
 * Example 1: Delivered
 * ```ts
 * // { subscriber: 'audit', outcome: 'delivered', reason: null }
 * ```
 *
 * @example
 * Example 2: Skipped by an open circuit
 * ```ts
 * // { subscriber: 'analytics', outcome: 'skipped', reason: 'circuit open' }
 * ```
 *
 * @public
 */
export interface IDeliveryRecord {
  /**
   * @summary The name of the subscriber: a subsystem id or a subscription name.
   */
  readonly subscriber: string;
  /**
   * @summary The result of the delivery.
   * @description `failed` means that the subscriber threw. `skipped` means
   * that its circuit was open or its filter refused the payload.
   */
  readonly outcome: TDeliveryOutcome;
  /**
   * @summary Why the delivery failed or was skipped, or `null` for a delivery.
   */
  readonly reason: string | null;
}

/**
 * @summary What happened to one broadcast.
 * @public
 */
export type TBroadcastOutcome = (typeof BROADCAST_OUTCOMES)[number];

/**
 * @summary One broadcast, as kept in the history.
 *
 * @description
 * Identifies the broadcast (`messageId`, `traceId`, `eventId`, `source`,
 * `timestamp`), says whether it came from another tab (`remote`), whether
 * it was `fanned-out` or `rejected` (with the `reason`), lists every
 * delivery, names the scope relay it was sent on to (`relayed`, or `null`),
 * and holds the full fingerprint `trail`: the sender's entries,
 * `fanned-out`, one entry per delivery, then `relayed` when it was.
 *
 * @example
 * Example 1: Reading the latest broadcast
 * ```ts
 * const [latest] = control.views.history.getSnapshot().slice(-1);
 * console.table(latest.deliveries);
 * ```
 *
 * @example
 * Example 2: Following a trace
 * ```ts
 * history.getSnapshot().filter((r) => r.traceId === traceId);
 * ```
 *
 * @public
 */
export interface IBroadcastRecord {
  /**
   * @summary The id of the broadcast packet.
   */
  readonly messageId: string;
  /**
   * @summary The id of the trace of the broadcast.
   */
  readonly traceId: string;
  /**
   * @summary The id of the event.
   */
  readonly eventId: string;
  /**
   * @summary The id of the subsystem that sent the broadcast.
   */
  readonly source: string;
  /**
   * @summary The time of the fan-out, in Unix milliseconds.
   */
  readonly timestamp: number;
  /**
   * @summary Tells if the broadcast came from another tab.
   */
  readonly remote: boolean;
  /**
   * @summary The result of the broadcast: `fanned-out` or `rejected`.
   * @description A failed delivery does not change the result. See `deliveries`.
   */
  readonly outcome: TBroadcastOutcome;
  /**
   * @summary The scope relay that got the broadcast, or `null`.
   */
  readonly relayed: TScope | null;
  /**
   * @summary Why the broadcast was rejected, or `null`.
   */
  readonly reason: string | null;
  /**
   * @summary One record for each subscriber, in delivery order.
   */
  readonly deliveries: readonly IDeliveryRecord[];
  /**
   * @summary The full fingerprint trail of the broadcast.
   * @description The trail has the entries of the sender, then `fanned-out`,
   * one entry for each delivery, and `relayed` when a relay got it.
   */
  readonly trail: IFingerprintTrail;
}

/**
 * @summary The Notification Center's state: counters.
 *
 * @example
 * Example 1: A quiet platform
 * ```ts
 * // { events: 4, subscriptions: 2, broadcasts: 10, delivered: 18, failed: 0, rejected: 0, relayed: 3 }
 * ```
 *
 * @example
 * Example 2: Alerting on failing subscribers
 * ```ts
 * if (state.getSnapshot().failed! > 0) console.warn('a subscriber is failing');
 * ```
 *
 * @public
 */
export interface INotificationData {
  /**
   * @summary The number of registered events.
   */
  events: number;
  /**
   * @summary The number of programmatic subscriptions.
   */
  subscriptions: number;
  /**
   * @summary The number of broadcasts that the center fanned out.
   */
  broadcasts: number;
  /**
   * @summary The number of deliveries that succeeded.
   */
  delivered: number;
  /**
   * @summary The number of deliveries where the subscriber threw.
   */
  failed: number;
  /**
   * @summary The number of broadcasts that access control or strict mode refused.
   */
  rejected: number;
  /**
   * @summary The number of broadcasts that went to a scope relay.
   */
  relayed: number;
}

/**
 * @summary The Notification Center's control interface.
 *
 * @description
 * `registerEvent` adds or replaces an event definition. `subscribe` adds a
 * programmatic subscription and returns its unsubscribe function. `observe`
 * calls an observer with every history record (the view keeps only the last
 * ones) and returns the function that stops it. `attachRelay` attaches the
 * scope relay for one scope (replacing any earlier one) and returns the
 * function that detaches it: every broadcast of that scope sent from this tab
 * is handed to it after the local fan-out. Views: `state` (counters) and
 * `history` (the last broadcasts, oldest first).
 *
 * @example
 * Example 1: Registering an event at runtime
 * ```ts
 * control.commands.registerEvent({ eventId: 'chat:typing', publishers: ['chat'] });
 * ```
 *
 * @example
 * Example 2: A subscription tied to a component's life
 * ```ts
 * onMounted(() => (stop = control.commands.subscribe('chat:typing', showTyping)));
 * onUnmounted(() => stop());
 * ```
 *
 * @public
 */
export interface INotificationControl {
  /**
   * @summary The commands of the Notification Center.
   */
  readonly commands: {
    /**
     * @summary Adds an event definition, or replaces the one with the same id.
     * @example
     * Letting only Chat announce typing
     * ```ts
     * commands.registerEvent({ eventId: 'chat:typing', publishers: ['chat'] });
     * ```
     * @param {IEventDefinition} definition The definition.
     */
    registerEvent(definition: IEventDefinition): void;
    /**
     * @summary Adds a programmatic subscription to an event.
     * @description The listener gets a copy of the payload and the header of
     * the packet. A listener that throws is recorded as `failed`.
     * @example
     * A subscription that ends with a component
     * ```ts
     * const stop = commands.subscribe('chat:typing', showTyping, { subscriber: 'ui' });
     * onUnmounted(stop);
     * ```
     * @param {string} eventId The id of the event.
     * @param {TEventListener} listener Called for each broadcast of the event.
     * @param {ISubscriptionOptions} [options] The name, priority, filter and limit of the subscription.
     * @returns {() => void} Removes the subscription.
     */
    subscribe(
      eventId: string,
      listener: TEventListener,
      options?: ISubscriptionOptions,
    ): () => void;
    /**
     * @summary Calls an observer with each history record.
     * @description The `history` view keeps only the last records. Use this
     * command to see each record, as the Logger does.
     * @example
     * Archiving every broadcast
     * ```ts
     * const stop = commands.observe((record) => archive(record));
     * ```
     * @param {(record: IBroadcastRecord) => void} observer Called with each new record.
     * @returns {() => void} Stops the observer.
     */
    observe(observer: (record: IBroadcastRecord) => void): () => void;
    /**
     * @summary Attaches the scope relay for one scope.
     * @description After the local fan-out, the center gives each broadcast of
     * that scope that this tab sent to the relay. A new relay for the same scope
     * replaces the old one.
     * @example
     * Attaching the Window client
     * ```ts
     * const detach = commands.attachRelay({ scope: 'window', publish: (e) => client.publish(e) });
     * ```
     * @param {IScopeRelay} relay The relay.
     * @returns {() => void} Detaches the relay, if it is still the attached one.
     */
    attachRelay(relay: IScopeRelay): () => void;
  };
  /**
   * @summary The views of the Notification Center.
   */
  readonly views: {
    /**
     * @summary The counters of the Notification Center.
     */
    readonly state: IView<INotificationData>;
    /**
     * @summary The last broadcasts, oldest first.
     * @description The view keeps `historySize` records.
     */
    readonly history: IView<readonly IBroadcastRecord[]>;
  };
}

/**
 * @summary Options for {@linkcode createNotificationCenter}.
 *
 * @description
 * `events` registers events up front. `strict` refuses broadcasts of
 * unregistered events (default `false`). `historySize` bounds the history
 * (default 100). `failureThreshold` and `resetTimeoutMs` tune the circuit
 * breakers (defaults 3 and 30 000 ms). `now` replaces the clock.
 *
 * @example
 * Example 1: A strict registry
 * ```ts
 * createNotificationCenter({ strict: true, events: catalog });
 * ```
 *
 * @example
 * Example 2: Fast breakers in a test
 * ```ts
 * createNotificationCenter({ failureThreshold: 1, resetTimeoutMs: 10 });
 * ```
 *
 * @public
 */
export interface INotificationOptions {
  /**
   * @summary The events to register at the start.
   */
  readonly events?: readonly IEventDefinition[];
  /**
   * @summary Refuses broadcasts of events that are not registered.
   * @description The default is `false`.
   */
  readonly strict?: boolean;
  /**
   * @summary The number of broadcasts that the history keeps.
   * @description The default is 100.
   */
  readonly historySize?: number;
  /**
   * @summary The number of failures in a row that opens the circuit of a subscriber.
   * @description The default is 3.
   */
  readonly failureThreshold?: number;
  /**
   * @summary The time that a circuit stays open, in milliseconds.
   * @description The default is 30000. After it, the breaker lets one delivery through as a test.
   */
  readonly resetTimeoutMs?: number;
  /**
   * @summary The clock, in Unix milliseconds.
   * @description The default is the clock of the kernel (`ctx.now()`).
   * @deprecated Give `now` to the kernel (`IKernelOptions.now`). The unit reads it with `ctx.now()`. This option still wins when it is set. A later release removes it (CC-09).
   */
  readonly now?: () => number;
  /**
   * @summary Extra features of the subsystem (ARCHITECTURE §24.5).
   * @description A feature brings its own state, processors and features. It
   * cannot replace a built-in feature (`FeatureConflictError`). To switch a
   * built-in feature off, use the kernel option `disabled`.
   */
  readonly features?: readonly IUnitDefinition[];
}

/**
 * @summary How a broadcast reached this tab, for {@linkcode INotificationCenter.fanOut}.
 *
 * @description
 * `remote: true` marks a broadcast that came from another tab (through a
 * scope relay and the Queue's `ingest`). It is delivered to every
 * subscriber here, including one with the sender's id (that is another
 * instance of it), and it is not relayed again.
 *
 * @example
 * Example 1: A local broadcast (the default)
 * ```ts
 * await notification.fanOut(kernel, envelope);
 * ```
 *
 * @example
 * Example 2: One from another tab
 * ```ts
 * await notification.fanOut(kernel, envelope, { remote: true });
 * ```
 *
 * @public
 */
export interface IFanOutOptions {
  /**
   * @summary Marks a broadcast that came from another tab.
   * @description The default is `false`. A remote broadcast reaches a
   * subscriber with the id of the sender, and it does not go to a relay.
   */
  readonly remote?: boolean;
}

/**
 * @summary The Notification Center: its subsystem and the fan-out the Queue calls.
 *
 * @description
 * `subsystem` is the centralized, tab-scoped subsystem to register with the
 * kernel. `fanOut(kernel, envelope)` delivers one broadcast to every allowed
 * subscriber; pass it to the Queue's `fanOut` option.
 *
 * @example
 * Example 1: Registering and wiring
 * ```ts
 * const notification = createNotificationCenter();
 * const queue = createQueue({ fanOut: notification.fanOut });
 * ```
 *
 * @example
 * Example 2: Using the fan-out without the Queue
 * ```ts
 * new Kernel([notification.subsystem, ...subsystems], {
 *   router: (kernel) => ({
 *     route: (envelope) =>
 *       envelope.metadata.target === null ? notification.fanOut(kernel, envelope) : kernel.deliver(envelope),
 *   }),
 * });
 * ```
 *
 * @public
 */
export interface INotificationCenter {
  /**
   * @summary The subsystem to register with the kernel: id `notification`, centralized, Tab scope.
   */
  readonly subsystem: ISubsystemDefinition<INotificationData, INotificationControl>;
  /**
   * @summary Delivers one broadcast to every allowed subscriber.
   * @description The Queue calls it for each broadcast. Give it to the Queue
   * as the `fanOut` option.
   * @example
   * Wiring it to the Queue
   * ```ts
   * const queue = createQueue({ fanOut: notification.fanOut });
   * ```
   * @param {Kernel} kernel The kernel, to reach subsystem subscribers.
   * @param {IPacketEnvelope} envelope The broadcast (`metadata.target` is `null`).
   * @param {IFanOutOptions} [options] `remote: true` for a broadcast from another tab.
   * @returns {Promise<void>} Resolves once every subscriber has been handled (and the relay, if any, has it).
   * @throws {UnitUnavailableError} While the Notification Center is not running.
   * @throws {BroadcastRejectedError} When the source may not publish the event, or strict mode does not know it.
   */
  fanOut(kernel: Kernel, envelope: IPacketEnvelope, options?: IFanOutOptions): Promise<void>;
}

/** @summary A programmatic subscription. @internal */
export interface ISubscription {
  readonly key: string;
  readonly eventId: string;
  readonly listener: TEventListener;
  readonly subscriber: string;
  readonly priority: number;
  readonly filter?: (payload: unknown) => boolean;
  readonly maxExecutions?: number;
  executions: number;
}

/** @summary One delivery target: a subsystem or a programmatic subscription. @internal */
export type TTarget =
  | { readonly kind: 'unit'; readonly subscriber: string; readonly priority: number }
  | {
      readonly kind: 'listener';
      readonly subscriber: string;
      readonly priority: number;
      readonly subscription: ISubscription;
    };
