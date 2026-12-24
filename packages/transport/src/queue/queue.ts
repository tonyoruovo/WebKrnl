/**
 * @fileoverview
 * @summary The Queue: the kernel's packet router, with admission, priorities, ordering, retries and dead letters.
 * @description
 * Implements the Queue of docs/ARCHITECTURE.md §10 and §10.1. Every packet a
 * port produces reaches {@linkcode IQueue.router}; the Queue owns scheduling,
 * the kernel owns delivery, and the Notification Center owns broadcast fan-out.
 *
 * ```text
 *   port.send / port.request
 *     --> route(envelope)
 *           send rule (broadcasts stay in their sender's scope)    --> QueueRejectedError('scope')
 *           admission (Global State's canAccept, when it runs)      --> QueueRejectedError('admission')
 *           depth limit (CRITICAL is never refused)                 --> QueueRejectedError('overflow')
 *           stamp `enqueued`, beginWork
 *     --> waiting, by tier: CRITICAL > HIGH > MEDIUM > LOW, FIFO within a tier;
 *         packets sharing an orderingKey go one at a time
 *     --> dispatch (CRITICAL at once, the rest through the scheduler), at most maxActive at a time
 *           stamp `dispatched`
 *           request  --> kernel.deliver          broadcast --> fanOut (Notification Center)
 *   other tabs --ingest(envelope)--> deduplicate (messageId) --> new span, same trace --> admission
 *     --> waiting --> fanOut(kernel, envelope, { remote: true })
 *     --> settle
 *           completed                    stamp `completed`, resolve with the reply
 *           target not running           stamp `retry-scheduled`, retry with backoff; then dead letter
 *           expired                      dead letter
 *           target threw                 stamp `failed`, reject (not retried)
 *           endWork, record the trail
 *   ```
 *
 * Nothing is dispatched while the Queue is not running or is suspended;
 * packets wait. When the Queue is destroyed, waiting packets are refused
 * (`stopped`).
 *
 * @example
 * Wiring the three centralized subsystems
 * ```ts
 * const notification = createNotificationCenter();
 * const queue = createQueue({ fanOut: notification.fanOut });
 * const kernel = new Kernel(
 *   [createDevice(), queue.subsystem, notification.subsystem, ...subsystems],
 *   { router: queue.router },
 * );
 * ```
 *
 * @example
 * Following a packet
 * ```ts
 * const { views } = kernel.unit<IQueueControl>('queue').control!;
 * views.trails.getSnapshot().find((p) => p.messageId === id)?.trail.entries;
 * ```
 *
 * @throws {QueueRejectedError} From the router when a packet is refused.
 * @author MathAid
 */

import {
  createScheduler,
  createDeduplicator,
  createRingBuffer,
  createStore,
  LateBinding,
  makeFingerprint,
  appendFingerprint,
  assertSendAllowed,
  PacketExpiredError,
  UnitUnavailableError,
  computeBackoff,
  defineSubsystem,
  watchSignOut,
  type TImportance,
  type IUnitContext,
  type Kernel,
  type IFingerprint,
  type IPacketEnvelope,
  type IFingerprintTrail,
  after,
  withFeatures,
} from '@webkrnl/core';
import { DEPENDENCY_KIND, IMPORTANCE, LOG_LEVEL, SCOPE, SUBSYSTEM_KIND } from '@webkrnl/core';

import type { IFanOutOptions } from '../notification/notification.types';

import {
  TIERS,
  QUEUE_ID,
  TASK_PRIORITY,
  DEAD_LETTER_COLLECTION,
  DEVICE_ID,
  STORAGE_ID,
  AUTH_ID,
  DEFAULT_RETRIES,
  DEFAULT_RETRY_BASE_MS,
  DEFAULT_RETRY_STRATEGY,
  SETTLE_OUTCOME,
} from './queue.const';
import { QueueRejectedError } from './queue.error';
import type {
  IQueueOptions,
  IQueue,
  TFanOut,
  IItem,
  ISettledPacket,
  IDeadLetter,
  IQueueData,
  IStoredCollection,
  IAdmissionControl,
  TRejectionReason,
  ICollectionSource,
} from './queue.types';

/** @summary Statuses of a target that may still come to run: worth a retry. @internal */
let retryableStatuses: ReadonlySet<string> | undefined;

/**
 * @summary Returns the statuses of a target that may still come to run: worth a retry.
 * @description Created on first use, then kept (C-06).
 * @returns {ReadonlySet<string>} The value.
 */
function retryableStatusSet(): ReadonlySet<string> {
  return (retryableStatuses ??= new Set(['UNINITIALIZED', 'INITIALIZING', 'SUSPENDED', 'FAILED']));
}

/** @summary Statuses of a target that will not run again by itself: destroyed, or switched off on purpose. @internal */
let finalStatuses: ReadonlySet<string> | undefined;

/**
 * @summary Returns the statuses of a target that will never run again.
 * @description Created on first use, then kept (C-06).
 * @returns {ReadonlySet<string>} The value.
 */
function finalStatusSet(): ReadonlySet<string> {
  return (finalStatuses ??= new Set(['DISABLED', 'DESTROYING', 'DESTROYED']));
}

/**
 * @summary Creates the Queue.
 *
 * @description
 * Returns the subsystem (id {@linkcode QUEUE_ID}, centralized, Tab scope,
 * optionally depending on `state/device` for admission) and the router.
 * Broadcasts go to `options.fanOut` (the Notification Center's), or to the
 * kernel's direct broadcast without one.
 *
 * @example
 * Example 1: With the Notification Center
 * ```ts
 * const queue = createQueue({ fanOut: notification.fanOut });
 * ```
 *
 * @example
 * Example 2: Persisting dead letters once Storage runs
 * ```ts
 * const { commands } = kernel.unit<IQueueControl>('queue').control!;
 * await commands.bindDeadLetterSink((letter) => storage.commands.append('dead-letters', letter));
 * ```
 *
 * @param {IQueueOptions} [options] Fan-out, retries, limits, history sizes, scheduler, clock and jitter source.
 * @returns {IQueue} The subsystem and its router.
 *
 * @public
 */
export function createQueue(options: IQueueOptions = {}): IQueue {
  // The `now` option wins. Otherwise `init` binds the clock of the kernel (CC-09).
  let now: () => number = options.now ?? Date.now;
  let random: (() => number) | undefined = options.random;
  const maxRetries = options.retry?.retries ?? options.maxRetries ?? DEFAULT_RETRIES;
  const retryBaseMs = options.retry?.baseMs ?? options.retryBaseMs ?? DEFAULT_RETRY_BASE_MS;
  const retryStrategy = options.retry?.strategy ?? options.retryStrategy ?? DEFAULT_RETRY_STRATEGY;
  const maxDepth = options.maxDepth ?? 1000;
  const maxActive = options.maxActive ?? 8;
  const deadLetterCapacity = options.deadLetterCapacity ?? 100;
  const trailHistory = options.trailHistory ?? 50;
  const scheduler = options.scheduler ?? createScheduler();
  let ids: () => string = options.ids ?? (() => crypto.randomUUID());
  const dedupe = createDeduplicator(options.dedupeCapacity ?? 1000);
  const fanOut: TFanOut = options.fanOut ?? directFanOut;

  const tiers = new Map<TImportance, IItem[]>(TIERS.map((tier) => [tier, []]));
  const retrying = new Set<IItem>();
  const busyKeys = new Set<string>();
  const trails = createRingBuffer<ISettledPacket>(trailHistory);
  const observers = new Set<(settled: ISettledPacket) => void>();
  const deadLetters = createStore<readonly IDeadLetter[]>([]);
  const sink = new LateBinding<IDeadLetter>({ capacity: deadLetterCapacity });
  let context: IUnitContext<IQueueData> | null = null;
  let suspended = false;
  let stopped = false;
  let active = 0;
  /** The kernel routing through the Queue, for replays. */
  let lastKernel: Kernel | null = null;
  // The Storage collection of dead letters, while Storage runs.
  let stored: IStoredCollection<IDeadLetter> | null = null;

  const waiting = () => TIERS.reduce((sum, tier) => sum + tiers.get(tier)!.length, 0);
  const counters = (update?: (s: IQueueData) => void) =>
    context?.state.update((s) => {
      update?.(s);
      s.depth = waiting() + retrying.size;
      s.inFlight = active;
      s.retrying = retrying.size;
      s.deadLetters = deadLetters.view.getSnapshot().length;
    });

  const fingerprint = (actionName: string, extra: Partial<IFingerprint> = {}) =>
    makeFingerprint(QUEUE_ID, actionName, { timestamp: now(), ...extra });

  const stamp = (item: IItem, actionName: string, extra: Partial<IFingerprint> = {}) => {
    item.envelope = {
      ...item.envelope,
      fingerprints: appendFingerprint(item.envelope.fingerprints, fingerprint(actionName, extra)),
    };
  };

  const bounded = <T>(list: readonly T[], item: T, size: number) => {
    const next = [...list, item];
    return next.length > size ? next.slice(next.length - size) : next;
  };

  const record = (
    envelope: IPacketEnvelope,
    outcome: ISettledPacket['outcome'],
    reason: string | null,
    trail: IFingerprintTrail = envelope.fingerprints,
  ) => {
    const { messageId, traceId, source, target } = envelope.metadata;
    const settled: ISettledPacket = {
      messageId,
      traceId,
      eventId: envelope.eventId,
      source,
      target,
      outcome,
      reason,
      trail,
    };
    trails.push(settled);
    for (const observer of [...observers]) {
      try {
        observer(settled);
      } catch (error) {
        context?.report(error);
      }
    }
  };

  const admission = () => context?.dependency<IAdmissionControl>(DEVICE_ID);

  /**
   * @throws {QueueRejectedError} When the Queue refuses a packet.
   */
  function refuse(envelope: IPacketEnvelope, reason: TRejectionReason, detail?: string): never {
    const message = detail ?? reason;
    const trail = appendFingerprint(
      envelope.fingerprints,
      fingerprint('rejected', { level: LOG_LEVEL.WARN, message }),
    );
    record(envelope, SETTLE_OUTCOME.REJECTED, message, trail);
    counters((s) => void s.rejected++);
    throw new QueueRejectedError(reason, envelope.metadata.messageId);
  }

  async function route(
    kernel: Kernel,
    envelope: IPacketEnvelope,
    expectReply: boolean,
    remote = false,
  ): Promise<unknown> {
    const { metadata, importance } = envelope;
    if (stopped) refuse(envelope, 'stopped');

    // The send rule binds this tab's senders; a remote sender was checked in its own tab.
    const senderScope = remote ? undefined : kernel.scopeOf(metadata.source);
    if (senderScope !== undefined) {
      try {
        assertSendAllowed({
          sender: metadata.source,
          senderScope,
          packetScope: metadata.scope,
          target: metadata.target,
        });
      } catch (error) {
        refuse(envelope, 'scope', (error as Error).message);
      }
    }
    const control = admission();
    if (control && !control.commands.canAccept(importance)) refuse(envelope, 'admission');
    if (importance !== IMPORTANCE.CRITICAL && waiting() + retrying.size >= maxDepth) {
      refuse(envelope, 'overflow');
    }

    return new Promise((resolve, reject) => {
      const item: IItem = {
        envelope,
        expectReply,
        resolve,
        reject,
        kernel,
        remote,
        attempts: 0,
        previousWait: retryBaseMs,
        cancelRetry: null,
      };
      stamp(item, remote ? 'ingested' : 'enqueued');
      control?.commands.beginWork({
        id: metadata.messageId,
        subsystemId: metadata.source,
        importance,
        label: envelope.eventId,
      });
      tiers.get(importance)!.push(item);
      counters();
      pump();
    });
  }

  /** Takes the next item that may run: highest tier first, skipping busy ordering keys. */
  function next(): IItem | undefined {
    for (const tier of TIERS) {
      const list = tiers.get(tier)!;
      const index = list.findIndex((item) => {
        const key = item.envelope.metadata.orderingKey;
        return key === undefined || !busyKeys.has(key);
      });
      if (index >= 0) return list.splice(index, 1)[0];
    }
    return undefined;
  }

  // Waiters of router.idle(): resolved when nothing waits or runs.
  const idleWaiters = new Set<() => void>();
  const isIdle = () => active === 0 && TIERS.every((tier) => tiers.get(tier)!.length === 0);
  function checkIdle(): void {
    if (idleWaiters.size === 0 || !isIdle()) return;
    for (const resolve of [...idleWaiters]) resolve();
    idleWaiters.clear();
  }

  function pump(): void {
    while (context && !suspended && !stopped && active < maxActive) {
      const item = next();
      if (!item) break;
      const key = item.envelope.metadata.orderingKey;
      if (key !== undefined) busyKeys.add(key);
      active += 1;
      const run = () => dispatch(item);
      if (item.envelope.importance === IMPORTANCE.CRITICAL) void run();
      else void scheduler.postTask(run, TASK_PRIORITY[item.envelope.importance]);
    }
    counters();
    checkIdle();
  }

  /**
   * @throws {PacketExpiredError} When a packet's time to live has passed before delivery.
   */
  async function dispatch(item: IItem): Promise<void> {
    const { metadata } = item.envelope;
    item.attempts += 1;
    try {
      if (metadata.ttl !== undefined && now() > metadata.timestamp + metadata.ttl) {
        throw new PacketExpiredError(`Packet ${metadata.messageId} expired before delivery.`);
      }
      stamp(item, 'dispatched', { counter: item.attempts > 1 ? item.attempts : null });
      let reply: unknown;
      if (metadata.target === null) {
        await fanOut(item.kernel, item.envelope, item.remote ? { remote: true } : undefined);
      } else {
        // The trail comes back with the target's own entries, whether it replies or throws.
        reply = await item.kernel.deliver(item.envelope, {
          onTrail: (trail) => (item.envelope = { ...item.envelope, fingerprints: trail }),
        });
      }
      stamp(item, 'completed');
      settle(item, SETTLE_OUTCOME.COMPLETED, null);
      counters((s) => void s.completed++);
      item.resolve(item.expectReply ? reply : undefined);
    } catch (error) {
      failed(item, error);
    }
  }

  function failed(item: IItem, error: unknown): void {
    const message = error instanceof Error ? error.message : String(error);
    if (error instanceof UnitUnavailableError && retryableStatusSet().has(error.status)) {
      if (item.attempts <= maxRetries) return retry(item, message);
      return deadLetter(item, 'undeliverable', error);
    }
    if (error instanceof UnitUnavailableError && finalStatusSet().has(error.status)) {
      return deadLetter(item, 'undeliverable', error);
    }
    if (error instanceof PacketExpiredError) return deadLetter(item, 'expired', error);

    stamp(item, 'failed', { level: LOG_LEVEL.ERROR, message });
    settle(item, SETTLE_OUTCOME.FAILED, message);
    counters((s) => void s.failed++);
    item.reject(error);
  }

  function retry(item: IItem, message: string): void {
    const wait = computeBackoff({
      base: retryBaseMs,
      attempts: item.attempts,
      strategy: retryStrategy,
      previousWait: item.previousWait,
      random,
    });
    item.previousWait = wait;
    stamp(item, 'retry-scheduled', { level: LOG_LEVEL.WARN, counter: item.attempts, message });
    active -= 1; // keeps its ordering key, so later packets with that key stay behind it
    retrying.add(item);
    item.cancelRetry = after(wait, () => {
      item.cancelRetry = null;
      retrying.delete(item);
      const key = item.envelope.metadata.orderingKey;
      if (key !== undefined) busyKeys.delete(key);
      tiers.get(item.envelope.importance)!.unshift(item);
      pump();
    });
    pump();
  }

  function deadLetter(item: IItem, reason: IDeadLetter['reason'], error: Error): void {
    stamp(item, 'dead-lettered', { level: LOG_LEVEL.ERROR, message: error.message });
    const letter: IDeadLetter = {
      envelope: item.envelope,
      reason,
      attempts: item.attempts,
      failedAt: now(),
    };
    deadLetters.set(bounded(deadLetters.view.getSnapshot(), letter, deadLetterCapacity));
    void Promise.resolve()
      .then(() => sink.write(letter))
      .catch((sinkError: unknown) => console.warn('[queue] dead-letter sink failed:', sinkError));
    settle(item, SETTLE_OUTCOME.DEAD_LETTERED, reason);
    counters();
    item.reject(error);
  }

  /** Releases an item that left the Queue: work tracking, ordering key, slot, trail. */
  function settle(item: IItem, outcome: ISettledPacket['outcome'], reason: string | null): void {
    const { messageId, orderingKey } = item.envelope.metadata;
    admission()?.commands.endWork(messageId);
    if (orderingKey !== undefined) busyKeys.delete(orderingKey);
    active -= 1;
    record(item.envelope, outcome, reason);
    pump();
  }

  /** Refuses every waiting packet: the Queue is going away. */
  function drain(): void {
    const pending = [...TIERS.flatMap((tier) => tiers.get(tier)!.splice(0)), ...retrying];
    for (const item of pending) {
      item.cancelRetry?.();
      admission()?.commands.endWork(item.envelope.metadata.messageId);
      const trail = appendFingerprint(
        item.envelope.fingerprints,
        fingerprint('rejected', { level: LOG_LEVEL.WARN, message: 'stopped' }),
      );
      record(item.envelope, SETTLE_OUTCOME.REJECTED, 'stopped', trail);
      item.reject(new QueueRejectedError('stopped', item.envelope.metadata.messageId));
    }
    retrying.clear();
    busyKeys.clear();
  }

  const readable = { readable: true } as const;
  const subsystem = withFeatures(
    defineSubsystem({
      id: QUEUE_ID,
      scope: SCOPE.TAB,
      kind: SUBSYSTEM_KIND.CENTRALIZED,
      requires: [
        { target: DEVICE_ID, kind: DEPENDENCY_KIND.OPTIONAL },
        { target: STORAGE_ID, kind: DEPENDENCY_KIND.OPTIONAL },
        { target: AUTH_ID, kind: DEPENDENCY_KIND.OPTIONAL },
      ],
      state: {
        initial: {
          depth: 0,
          inFlight: 0,
          retrying: 0,
          deadLetters: 0,
          completed: 0,
          failed: 0,
          rejected: 0,
          duplicates: 0,
        } as IQueueData,
        policy: {
          depth: readable,
          inFlight: readable,
          retrying: readable,
          deadLetters: readable,
          completed: readable,
          failed: readable,
          rejected: readable,
          duplicates: readable,
        },
      },
      init(ctx) {
        now = options.now ?? (() => ctx.now());
        ids = options.ids ?? (() => ctx.ids());
        random = options.random ?? (() => ctx.random());
        context = ctx;
        stopped = false;
        suspended = false;
        pump();
        // With Storage, dead letters survive a reload: load the stored ones, then store new ones.
        const stopStorage =
          options.persistDeadLetters === false
            ? () => {}
            : ctx.watch<ICollectionSource>(STORAGE_ID, (storage) => {
                // A unit with the id `storage` that is not Storage (a test double) has no collections.
                if (typeof storage?.commands?.collection !== 'function') {
                  stored = null;
                  sink.unbind();
                  return;
                }
                const collection = storage.commands.collection<IDeadLetter>({
                  name: DEAD_LETTER_COLLECTION,
                  maxEntries: deadLetterCapacity,
                });
                stored = collection;
                collection
                  .entries()
                  .then((rows) => {
                    const current = deadLetters.view.getSnapshot();
                    const known = new Set(current.map((l) => l.envelope.metadata.messageId));
                    const restored = rows
                      .map((row) => row.value)
                      .filter((letter) => !known.has(letter.envelope.metadata.messageId));
                    if (restored.length > 0) {
                      deadLetters.set([...restored, ...current].slice(-deadLetterCapacity));
                      counters();
                    }
                    return sink.bind((letter) =>
                      collection.set(letter.envelope.metadata.messageId, letter),
                    );
                  })
                  .catch((error: unknown) => ctx.report(error));
              });
        // Sign-out (ARCHITECTURE §5.1): dead letters carry the payloads of the user.
        const stopSignOut = watchSignOut(ctx, async () => {
          deadLetters.set([]);
          sink.clear();
          counters();
          await stored?.clear();
        });
        return () => {
          stopSignOut();
          stopStorage();
          stored = null;
          stopped = true;
          drain();
          counters();
          context = null;
        };
      },
      suspend() {
        suspended = true;
      },
      resume() {
        suspended = false;
        pump();
      },
      control: (ctx) => ({
        commands: {
          replay(messageId: string): boolean {
            const letters = deadLetters.view.getSnapshot();
            const letter = letters.find((l) => l.envelope.metadata.messageId === messageId);
            if (!letter) return false;
            const kernel = lastKernel;
            if (!kernel) return false;
            deadLetters.set(letters.filter((l) => l !== letter));
            stored?.delete(messageId).catch((error: unknown) => ctx.report(error));
            const { ttl: _ttl, ...metadata } = letter.envelope.metadata;
            const envelope: IPacketEnvelope = {
              ...letter.envelope,
              metadata: { ...metadata, timestamp: now() },
              fingerprints: appendFingerprint(
                letter.envelope.fingerprints,
                fingerprint('replayed'),
              ),
            };
            counters();
            // The original caller is gone: the outcome is recorded in `trails` (and `deadLetters` again).
            route(kernel, envelope, false).catch(() => undefined);
            return true;
          },
          bindDeadLetterSink: (deadLetterSink: (letter: IDeadLetter) => void | Promise<void>) =>
            sink.bind(deadLetterSink),
          unbindDeadLetterSink: () => sink.unbind(),
          async ingest(envelope: IPacketEnvelope): Promise<boolean> {
            const kernel = lastKernel;
            if (!kernel || stopped)
              throw new QueueRejectedError('stopped', envelope.metadata.messageId);
            const { metadata } = envelope;
            if (
              metadata.target !== null ||
              metadata.scope === SCOPE.PAGE ||
              metadata.scope === SCOPE.TAB
            ) {
              refuse(
                envelope,
                'scope',
                'Only Window and Global broadcasts arrive from other tabs.',
              );
            }
            if (dedupe.seen(metadata.messageId)) {
              ctx.state.update((s) => void s.duplicates++);
              return false;
            }
            // A receiver starts its own trail on the same trace (ARCHITECTURE §9.4).
            const received: IPacketEnvelope = {
              ...envelope,
              metadata: { ...metadata, spanId: ids(), parentSpanId: metadata.spanId },
              fingerprints: { entries: [], dropped: 0 },
            };
            await route(kernel, received, false, true);
            return true;
          },
          observe(observer: (settled: ISettledPacket) => void) {
            observers.add(observer);
            return () => void observers.delete(observer);
          },
        },
        views: { state: ctx.state.readable, trails: trails.view, deadLetters: deadLetters.view },
      }),
    }),
    options.features,
  );

  return {
    subsystem,
    router(kernel) {
      lastKernel = kernel;
      return {
        route: (envelope, expectReply) => route(kernel, envelope, expectReply),
        idle: () =>
          isIdle() || stopped || suspended || !context
            ? Promise.resolve()
            : new Promise<void>((resolve) => idleWaiters.add(resolve)),
      };
    },
  };
}

/**
 * @summary The fan-out without a Notification Center: the kernel's direct broadcast.
 * @description A remote broadcast also reaches a subscriber with the sender's
 * id (another instance of it); a subscriber that throws is not the sender's problem.
 * @internal
 */
async function directFanOut(
  kernel: Kernel,
  envelope: IPacketEnvelope,
  options?: IFanOutOptions,
): Promise<void> {
  if (!options?.remote) return kernel.broadcast(envelope);
  for (const id of kernel.subscribers(envelope.eventId)) {
    await kernel.deliver(envelope, { to: id, clone: true }).catch(() => undefined);
  }
}
