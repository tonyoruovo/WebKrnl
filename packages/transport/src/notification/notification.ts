/**
 * @fileoverview
 * @summary The Notification Center: broadcast routing, subscriptions, access control and history.
 * @description
 * Implements the Notification Center of docs/ARCHITECTURE.md §10 and §10.1
 * (amendment A10). It owns **routing only**: the Queue owns scheduling and
 * retries and hands every broadcast to {@linkcode INotificationCenter.fanOut}.
 *
 * ```text
 *   Queue --fanOut(kernel, envelope)--> Notification Center
 *                                       +-- access control: may the source publish this event?
 *                                       +-- subscribers: subsystems listing it in `subscribes`
 *                                       |                + programmatic subscriptions
 *                                       |   each: access control, circuit breaker, filter
 *                                       |   each gets its own copy of the payload
 *                                       +-- history: one record and one trail per broadcast
 *                                       +-- scope relay (Window, Global): sent on beyond this tab
 *   ```
 *
 * A subscriber that throws is recorded as failed; it never fails the
 * broadcast or the sender.
 *
 * @example
 * Wiring it to the Queue and the kernel
 * ```ts
 * import { Kernel } from '@webkrnl/core';
 * import { createNotificationCenter } from '@webkrnl/transport';
 * import { createQueue } from '@webkrnl/transport';
 *
 * const notification = createNotificationCenter({
 *   events: [{ eventId: 'auth:login', publishers: ['auth'] }],
 * });
 * const queue = createQueue({ fanOut: notification.fanOut });
 * const kernel = new Kernel([queue.subsystem, notification.subsystem, ...subsystems], {
 *   router: queue.router,
 * });
 * ```
 *
 * @example
 * Subscribing from UI code
 * ```ts
 * const control = kernel.unit<INotificationControl>('notification').control!;
 * const stop = control.commands.subscribe('auth:login', (payload) => showWelcome(payload));
 * ```
 *
 * @throws {BroadcastRejectedError} From {@linkcode INotificationCenter.fanOut} when access control or strict mode refuses a broadcast.
 * @author MathAid
 */

import {
  createRingBuffer,
  makeFingerprint,
  UnitUnavailableError,
  appendFingerprint,
  defineSubsystem,
  type TScope,
  type IScopeRelay,
  type Kernel,
  type IPacketEnvelope,
} from '@webkrnl/core';
import { LOG_LEVEL, SCOPE, SUBSYSTEM_KIND, withFeatures } from '@webkrnl/core';

import { CircuitBreakers } from './circuit-breaker';
import { NOTIFICATION_ID } from './notification.const';
import { BroadcastRejectedError } from './notification.error';
import type {
  INotificationOptions,
  INotificationCenter,
  ISubscription,
  IBroadcastRecord,
  INotificationData,
  IFanOutOptions,
  TTarget,
  IDeliveryRecord,
  IEventDefinition,
  TEventListener,
  ISubscriptionOptions,
} from './notification.types';

/**
 * @summary Creates the Notification Center.
 *
 * @description
 * Returns the subsystem (id {@linkcode NOTIFICATION_ID}, centralized, Tab
 * scope) and its `fanOut`. The two share one registry, one set of
 * subscriptions, one set of circuit breakers and one history.
 *
 * @example
 * Example 1: With an event catalogue
 * ```ts
 * const notification = createNotificationCenter({
 *   events: [
 *     { eventId: 'auth:login', publishers: ['auth'] },
 *     { eventId: 'storage:changed', publishers: ['storage'] },
 *   ],
 * });
 * ```
 *
 * @example
 * Example 2: Reading the history in a debug panel
 * ```ts
 * const history = kernel.unit<INotificationControl>('notification').control!.views.history;
 * history.subscribe(() => render(history.getSnapshot()));
 * ```
 *
 * @param {INotificationOptions} [options] Events, strict mode, history size, breaker tuning and clock.
 * @returns {INotificationCenter} The subsystem and its fan-out.
 *
 * @public
 */
export function createNotificationCenter(options: INotificationOptions = {}): INotificationCenter {
  // The `now` option wins. Otherwise `init` binds the clock of the kernel (CC-09).
  let now: () => number = options.now ?? Date.now;
  const historySize = options.historySize ?? 100;
  const events = new Map((options.events ?? []).map((e) => [e.eventId, e]));
  const subscriptions: ISubscription[] = [];
  const breakers = new CircuitBreakers({
    failureThreshold: options.failureThreshold ?? 3,
    resetTimeoutMs: options.resetTimeoutMs ?? 30_000,
    now: () => now(),
  });
  const history = createRingBuffer<IBroadcastRecord>(historySize);
  const observers = new Set<(record: IBroadcastRecord) => void>();
  const relays = new Map<TScope, IScopeRelay>();
  let counters: ((update: (s: INotificationData) => void) => void) | null = null;
  let report: (error: unknown) => void = () => {};
  let nextKey = 0;

  const allowed = (list: readonly string[] | undefined, id: string) =>
    list === undefined || list.includes(id);

  const remember = (record: IBroadcastRecord) => {
    history.push(record);
    for (const observer of [...observers]) {
      try {
        observer(record);
      } catch (error) {
        report(error);
      }
    }
  };

  const fingerprint = (actionName: string, extra: Parameters<typeof makeFingerprint>[2] = {}) =>
    makeFingerprint(NOTIFICATION_ID, actionName, { timestamp: now(), ...extra });

  /**
   * @throws {UnitUnavailableError} When a packet targets a subsystem that cannot receive it.
   * @throws {BroadcastRejectedError} When a broadcast is refused: the source may not publish the event, or strict mode does not know it.
   */
  async function fanOut(
    kernel: Kernel,
    envelope: IPacketEnvelope,
    fanOutOptions: IFanOutOptions = {},
  ): Promise<void> {
    if (!counters) throw new UnitUnavailableError(NOTIFICATION_ID, 'not running');
    const remote = fanOutOptions.remote === true;
    const { eventId, metadata } = envelope;
    const definition = events.get(eventId);
    const base = {
      messageId: metadata.messageId,
      traceId: metadata.traceId,
      eventId,
      source: metadata.source,
      timestamp: now(),
      remote,
    };

    const refusal =
      definition === undefined && options.strict
        ? 'the event is not registered'
        : !allowed(definition?.publishers, metadata.source)
          ? `"${metadata.source}" may not publish it`
          : null;
    if (refusal) {
      const trail = appendFingerprint(
        envelope.fingerprints,
        fingerprint('rejected', { level: LOG_LEVEL.WARN, message: refusal }),
      );
      remember({
        ...base,
        outcome: 'rejected',
        reason: refusal,
        deliveries: [],
        relayed: null,
        trail,
      });
      counters((s) => void s.rejected++);
      throw new BroadcastRejectedError(eventId, refusal);
    }

    let trail = appendFingerprint(envelope.fingerprints, fingerprint('fanned-out'));
    const stamped: IPacketEnvelope = { ...envelope, fingerprints: trail };

    const targets: TTarget[] = [
      ...kernel
        .subscribers(eventId)
        .filter((id) => remote || id !== metadata.source) // a remote sender is another instance
        .map((id) => ({ kind: 'unit' as const, subscriber: id, priority: 0 })),
      ...subscriptions
        .filter((s) => s.eventId === eventId)
        .map((s) => ({
          kind: 'listener' as const,
          subscriber: s.subscriber,
          priority: s.priority,
          subscription: s,
        })),
    ]
      .filter((t) => allowed(definition?.subscribers, t.subscriber))
      .sort((a, b) => b.priority - a.priority); // stable: equal priorities keep their order

    const deliveries: IDeliveryRecord[] = [];
    const record = (
      target: TTarget,
      outcome: IDeliveryRecord['outcome'],
      reason: string | null,
    ) => {
      deliveries.push({ subscriber: target.subscriber, outcome, reason });
      trail = appendFingerprint(
        trail,
        fingerprint(outcome, {
          componentId: target.subscriber,
          level: outcome === 'failed' ? LOG_LEVEL.ERROR : LOG_LEVEL.INFO,
          message: reason,
        }),
      );
    };

    for (const target of targets) {
      const key = target.kind === 'unit' ? `unit:${target.subscriber}` : target.subscription.key;
      if (!breakers.allows(key)) {
        record(target, 'skipped', 'circuit open');
        continue;
      }
      try {
        if (target.kind === 'unit') {
          await kernel.deliver(stamped, { to: target.subscriber, clone: true });
        } else {
          const subscription = target.subscription;
          const payload = structuredClone(envelope.payload);
          if (subscription.filter && !subscription.filter(payload)) {
            record(target, 'skipped', 'filtered');
            continue;
          }
          subscription.executions += 1;
          if (
            subscription.maxExecutions !== undefined &&
            subscription.executions >= subscription.maxExecutions
          ) {
            removeSubscription(subscription);
          }
          const { payload: _payload, ...header } = stamped;
          await subscription.listener(payload, header);
        }
        breakers.succeeded(key);
        record(target, 'delivered', null);
      } catch (error) {
        breakers.failed(key);
        record(target, 'failed', error instanceof Error ? error.message : String(error));
      }
    }

    // Send it on beyond this tab, without the trail: receivers start their own (ARCHITECTURE §9.4).
    const relay = remote ? undefined : relays.get(metadata.scope);
    let relayed: TScope | null = null;
    if (relay) {
      try {
        relay.publish({ ...envelope, fingerprints: { entries: [], dropped: 0 } });
        relayed = relay.scope;
        trail = appendFingerprint(trail, fingerprint('relayed', { componentId: relay.scope }));
      } catch (error) {
        report(error);
        trail = appendFingerprint(
          trail,
          fingerprint('relay-failed', {
            componentId: relay.scope,
            level: LOG_LEVEL.ERROR,
            message: error instanceof Error ? error.message : String(error),
          }),
        );
      }
    }

    remember({
      ...base,
      outcome: 'fanned-out',
      reason: null,
      deliveries,
      relayed,
      trail,
    });
    counters((s) => {
      s.broadcasts += 1;
      if (relayed) s.relayed += 1;
      s.delivered += deliveries.filter((d) => d.outcome === 'delivered').length;
      s.failed += deliveries.filter((d) => d.outcome === 'failed').length;
    });
  }

  function removeSubscription(subscription: ISubscription): void {
    const index = subscriptions.indexOf(subscription);
    if (index < 0) return;
    subscriptions.splice(index, 1);
    breakers.forget(subscription.key);
    counters?.((s) => void (s.subscriptions = subscriptions.length));
  }

  const readable = { readable: true } as const;
  const subsystem = withFeatures(
    defineSubsystem({
      id: NOTIFICATION_ID,
      scope: SCOPE.TAB,
      kind: SUBSYSTEM_KIND.CENTRALIZED,
      state: {
        initial: {
          events: events.size,
          subscriptions: 0,
          broadcasts: 0,
          delivered: 0,
          failed: 0,
          rejected: 0,
          relayed: 0,
        } as INotificationData,
        policy: {
          events: readable,
          subscriptions: readable,
          broadcasts: readable,
          delivered: readable,
          failed: readable,
          rejected: readable,
          relayed: readable,
        },
      },
      init(ctx) {
        now = options.now ?? (() => ctx.now());
        counters = (update) => ctx.state.update(update);
        report = (error) => ctx.report(error);
        return () => {
          counters = null;
          report = () => {};
        };
      },
      control: (ctx) => ({
        commands: {
          registerEvent(definition: IEventDefinition) {
            events.set(definition.eventId, definition);
            ctx.state.update((s) => void (s.events = events.size));
          },
          subscribe(
            eventId: string,
            listener: TEventListener,
            subscribeOptions: ISubscriptionOptions = {},
          ) {
            const subscription: ISubscription = {
              key: `listener:${++nextKey}`,
              eventId,
              listener,
              subscriber: subscribeOptions.subscriber ?? 'app',
              priority: subscribeOptions.priority ?? 0,
              filter: subscribeOptions.filter,
              maxExecutions: subscribeOptions.maxExecutions,
              executions: 0,
            };
            subscriptions.push(subscription);
            ctx.state.update((s) => void (s.subscriptions = subscriptions.length));
            return () => removeSubscription(subscription);
          },
          observe(observer: (record: IBroadcastRecord) => void) {
            observers.add(observer);
            return () => void observers.delete(observer);
          },
          attachRelay(relay: IScopeRelay) {
            relays.set(relay.scope, relay);
            return () => {
              if (relays.get(relay.scope) === relay) relays.delete(relay.scope);
            };
          },
        },
        views: { state: ctx.state.readable, history: history.view },
      }),
    }),
    options.features,
  );

  return { subsystem, fanOut };
}
