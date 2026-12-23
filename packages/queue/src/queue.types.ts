/**
 * @fileoverview
 * @summary The types of `@webkrnl/queue`.
 * @author MathAid
 */

import type {
  IControlInterface,
  IFingerprintTrail,
  IPacketEnvelope,
  IPacketRouter,
  IRetryOptions,
  IScheduler,
  ISubsystemDefinition,
  IUnitDefinition,
  IView,
  Kernel,
  TBackoffStrategy,
  TImportance,
} from '@webkrnl/core';

import type { REJECTION_REASONS, DEAD_LETTER_REASONS, SETTLE_OUTCOMES } from './queue.const';

/**
 * @summary The Queue: its subsystem and the router to give the kernel.
 *
 * @description
 * `subsystem` is the centralized, tab-scoped subsystem to register.
 * `router` is the kernel's `router` option. Both share one queue.
 *
 * @example
 * Example 1: Registering
 * ```ts
 * const queue = createQueue();
 * new Kernel([queue.subsystem, ...subsystems], { router: queue.router });
 * ```
 *
 * @example
 * Example 2: Reading the counters
 * ```ts
 * kernel.unit<IQueueControl>('queue').control!.views.state.getSnapshot().depth;
 * ```
 *
 * @public
 */
export interface IQueue {
  /**
   * @summary The subsystem to register with the kernel: id `queue`, centralized, Tab scope.
   */
  readonly subsystem: ISubsystemDefinition<IQueueData, IQueueControl>;
  /**
   * @summary Builds the packet router of the kernel.
   * @description Give it to the kernel as the `router` option. The kernel calls it one time.
   * @example
   * Wiring the Queue
   * ```ts
   * new Kernel([queue.subsystem, ...subsystems], { router: queue.router });
   * ```
   * @param {Kernel} kernel The kernel that will route through it.
   * @returns {IPacketRouter} The router.
   */
  router(kernel: Kernel): IPacketRouter;
}

/** @summary A packet held by the Queue. @internal */
export interface IItem {
  envelope: IPacketEnvelope;
  readonly expectReply: boolean;
  readonly resolve: (value: unknown) => void;
  readonly reject: (error: unknown) => void;
  readonly kernel: Kernel;
  /** Came from another tab through `ingest`. */
  readonly remote: boolean;
  attempts: number;
  previousWait: number;

  /** @summary Cancels the scheduled retry, while one is scheduled. */

  cancelRetry: (() => void) | null;
}

/**
 * @summary The parts of Global State's control interface the Queue uses.
 *
 * @description
 * Admission (`canAccept`) and pending-work tracking (`beginWork`, `endWork`).
 * `@webkrnl/global-state`'s control interface satisfies it; the Queue reads
 * it through its optional dependency on `global-state`.
 *
 * @example
 * Example 1: What the Queue calls for each packet
 * ```ts
 * if (!admission.commands.canAccept(envelope.importance)) reject();
 * admission.commands.beginWork({ id: messageId, subsystemId: source, importance, label: eventId });
 * // ... when settled:
 * admission.commands.endWork(messageId);
 * ```
 *
 * @example
 * Example 2: A stand-in for tests
 * ```ts
 * const admission: IAdmissionControl = {
 *   commands: { canAccept: () => true, beginWork: () => true, endWork: () => {} },
 *   views: {},
 * };
 * ```
 *
 * @public
 */
export interface IAdmissionControl {
  /**
   * @summary The admission commands that the Queue calls.
   */
  readonly commands: {
    /**
     * @summary Tells if the platform accepts a packet of this importance now.
     * @param {TImportance} importance The importance of the packet.
     * @returns {boolean} `true` when the packet is accepted.
     */
    canAccept(importance: TImportance): boolean;
    /**
     * @summary Records a packet as work in progress.
     * @param {object} work The `id`, `subsystemId`, `importance` and optional `label` of the work.
     * @returns {boolean} `true` when the work is recorded.
     */
    beginWork(work: {
      /**
       * @summary The id of the work: the `messageId` of the packet.
       */
      readonly id: string;
      /**
       * @summary The id of the subsystem that sent the packet.
       */
      readonly subsystemId: string;
      /**
       * @summary The importance of the packet.
       */
      readonly importance: TImportance;
      /**
       * @summary A short text for the user: the event id of the packet.
       */
      readonly label?: string;
    }): boolean;
    /**
     * @summary Removes a packet from the work in progress.
     * @param {string} id The `messageId` of the packet.
     */
    endWork(id: string): void;
  };
  /**
   * @summary The views of the control interface.
   * @description The Queue does not use them. They are here because every control interface has views.
   */
  readonly views: Readonly<Record<string, IView<unknown>>>;
}

/**
 * @summary How a broadcast reached this tab: `remote: true` for one from another tab.
 * @description The same shape as `@webkrnl/notification`'s `IFanOutOptions`.
 * @public
 */
export interface IFanOutOptions {
  /**
   * @summary Marks a broadcast that came from another tab.
   * @description The default is `false`.
   */
  readonly remote?: boolean;
}

/**
 * @summary Hands a broadcast to the Notification Center.
 * @description `@webkrnl/notification`'s `fanOut` matches it. Without one,
 * the Queue uses the kernel's direct broadcast.
 * @public
 */
export type TFanOut = (
  kernel: Kernel,
  envelope: IPacketEnvelope,
  options?: IFanOutOptions,
) => Promise<void>;

/**
 * @summary Options for `createQueue`.
 *
 * @description
 * - `fanOut`: where broadcasts go (the Notification Center's `fanOut`).
 * - `maxRetries` (default 3), `retryBaseMs` (default 100) and
 *   `retryStrategy` (default `exponential-jitter`): retries of packets whose
 *   target is not running.
 * - `maxDepth` (default 1000): packets waiting before non-critical ones are refused.
 * - `maxActive` (default 8): packets dispatched at the same time.
 * - `deadLetterCapacity` (default 100) and `trailHistory` (default 50): how
 *   many dead letters and settled trails are kept.
 * - `dedupeCapacity` (default 1000): message ids remembered to drop repeats from other tabs.
 * - `scheduler`, `now`, `random` and `ids`: replace the scheduler, clock, jitter source and span ids.
 *
 * @example
 * Example 1: Wired to the Notification Center
 * ```ts
 * createQueue({ fanOut: notification.fanOut });
 * ```
 *
 * @example
 * Example 2: Fast, deterministic retries in a test
 * ```ts
 * createQueue({ retryBaseMs: 1, retryStrategy: 'exponential', maxRetries: 2 });
 * ```
 *
 * @public
 */
export interface IQueueOptions {
  /**
   * @summary Where broadcasts go: the `fanOut` of the Notification Center.
   * @description Without it, the Queue uses the direct broadcast of the kernel.
   */
  readonly fanOut?: TFanOut;
  /**
   * @summary The retries of a packet whose target does not run (CC-09).
   * @description The defaults are 3 retries, a first wait of 100 milliseconds
   * and the `exponential-jitter` strategy. After the last retry, the packet
   * becomes a dead letter.
   */
  readonly retry?: IRetryOptions;
  /**
   * @summary The number of retries for a packet whose target does not run.
   * @description The default is 3. After the last retry, the packet becomes a dead letter.
   * @deprecated Use `retry: { retries }` (CC-09). When both are set, `retry.retries` wins. A later release removes it.
   */
  readonly maxRetries?: number;
  /**
   * @summary The first wait before a retry, in milliseconds.
   * @description The default is 100.
   * @deprecated Use `retry: { baseMs }` (CC-09). When both are set, `retry.baseMs` wins. A later release removes it.
   */
  readonly retryBaseMs?: number;
  /**
   * @summary The backoff formula for retries.
   * @description The default is `exponential-jitter`.
   * @deprecated Use `retry: { strategy }` (CC-09). When both are set, `retry.strategy` wins. A later release removes it.
   */
  readonly retryStrategy?: TBackoffStrategy;
  /**
   * @summary The number of waiting packets above which the Queue refuses new ones.
   * @description The default is 1000. `CRITICAL` packets are never refused for depth.
   */
  readonly maxDepth?: number;
  /**
   * @summary The number of packets that the Queue delivers at the same time.
   * @description The default is 8.
   */
  readonly maxActive?: number;
  /**
   * @summary The number of dead letters that the Queue keeps and buffers.
   * @description The default is 100.
   */
  readonly deadLetterCapacity?: number;
  /**
   * @summary Keeps the dead letters in Storage when Storage runs, so they survive a reload.
   * @description The default is `true`. The Queue then binds the dead-letter
   * sink itself. Set `false` to bind your own sink.
   */
  readonly persistDeadLetters?: boolean;
  /**
   * @summary The number of settled packets that the `trails` view keeps.
   * @description The default is 50.
   */
  readonly trailHistory?: number;
  /**
   * @summary Runs the non-critical deliveries.
   * @description The default is a scheduler from `createScheduler`.
   */
  readonly scheduler?: IScheduler;
  /**
   * @summary The clock, in Unix milliseconds.
   * @description The default is the clock of the kernel (`ctx.now()`).
   * @deprecated Give `now` to the kernel (`IKernelOptions.now`). The unit reads it with `ctx.now()`. This option still wins when it is set. A later release removes it (CC-09).
   */
  readonly now?: () => number;
  /**
   * @summary The source of random numbers for the backoff jitter.
   * @description The default is the random source of the kernel (`ctx.random()`).
   * @deprecated Give `random` to the kernel (`IKernelOptions.random`). The unit reads it with `ctx.random()`. This option still wins when it is set. A later release removes it (CC-09).
   */
  readonly random?: () => number;
  /**
   * @summary Makes the span ids of envelopes from other tabs.
   * @description The default is the id source of the kernel (`ctx.ids()`).
   * @deprecated Give `ids` to the kernel (`IKernelOptions.ids`). The unit reads it with `ctx.ids()`. This option still wins when it is set. A later release removes it (CC-09).
   */
  readonly ids?: () => string;
  /**
   * @summary The number of message ids that the Queue remembers to drop repeats from other tabs.
   * @description The default is 1000.
   */
  readonly dedupeCapacity?: number;
  /**
   * @summary Extra features of the subsystem (ARCHITECTURE §24.5).
   * @description A feature brings its own state, processors and features. It
   * cannot replace a built-in feature (`FeatureConflictError`). To switch a
   * built-in feature off, use the kernel option `disabled`.
   */
  readonly features?: readonly IUnitDefinition[];
}

/**
 * @summary Why the Queue refused a packet.
 * @description
 * - `scope`: a broadcast outside its sender's scope.
 * - `admission`: Global State does not admit its importance now.
 * - `overflow`: too many packets are waiting.
 * - `stopped`: the Queue shut down with the packet still waiting.
 *
 * @public
 */
export type TRejectionReason = (typeof REJECTION_REASONS)[number];

/**
 * @summary Why a packet became a dead letter.
 * @public
 */
export type TDeadLetterReason = (typeof DEAD_LETTER_REASONS)[number];

/**
 * @summary A packet the Queue could not deliver.
 *
 * @description
 * `envelope` is the packet with its trail, `reason` says why (`undeliverable`
 * after the last retry, or `expired`), `attempts` counts deliveries tried,
 * and `failedAt` is when it was given up.
 *
 * Dead letters are kept in memory. When Storage runs, the Queue also keeps
 * them in the collection `queue.dead-letters`, so they survive a reload.
 * `replay(messageId)` sends one again.
 *
 * @example
 * Example 1: Listing dead letters
 * ```ts
 * for (const letter of queue.views.deadLetters.getSnapshot()) console.warn(letter.reason, letter.envelope.eventId);
 * ```
 *
 * @example
 * Example 2: Replaying everything after an outage
 * ```ts
 * for (const letter of queue.views.deadLetters.getSnapshot()) queue.commands.replay(letter.envelope.metadata.messageId);
 * ```
 *
 * @public
 */
export interface IDeadLetter {
  /**
   * @summary The packet, with its fingerprint trail.
   */
  readonly envelope: IPacketEnvelope;
  /**
   * @summary Why the Queue gave the packet up.
   * @description `undeliverable` means that the target did not run after the
   * last retry, or was destroyed. `expired` means that the time to live passed.
   */
  readonly reason: TDeadLetterReason;
  /**
   * @summary The number of deliveries that the Queue tried.
   */
  readonly attempts: number;
  /**
   * @summary The time when the Queue gave the packet up, in Unix milliseconds.
   */
  readonly failedAt: number;
}

/**
 * @summary How a packet left the queue.
 * @public
 */
export type TSettleOutcome = (typeof SETTLE_OUTCOMES)[number];

/**
 * @summary A packet the Queue has finished with, and its final trail.
 *
 * @description
 * `outcome` is `completed`, `failed` (the target or a subscriber refused it),
 * `dead-lettered` or `rejected`, with the `reason` when it is not
 * `completed`. `trail` is the full fingerprint trail: `sent`, `enqueued`,
 * `dispatched`, the target's own entries, then the outcome.
 *
 * @example
 * Example 1: A completed request
 * ```ts
 * // { eventId: 'auth:whoami', outcome: 'completed', trail: sent, enqueued, dispatched, delivered, completed }
 * ```
 *
 * @example
 * Example 2: Feeding a logger
 * ```ts
 * queue.views.trails.subscribe(() => logger.trace(queue.views.trails.getSnapshot().at(-1)));
 * ```
 *
 * @public
 */
export interface ISettledPacket {
  /**
   * @summary The id of the packet.
   */
  readonly messageId: string;
  /**
   * @summary The id of the trace of the packet.
   */
  readonly traceId: string;
  /**
   * @summary The id of the event.
   */
  readonly eventId: string;
  /**
   * @summary The id of the subsystem that sent the packet.
   */
  readonly source: string;
  /**
   * @summary The id of the target, or `null` for a broadcast.
   */
  readonly target: string | null;
  /**
   * @summary The result of the packet.
   * @description `failed` means that the target or a subscriber refused it.
   * `rejected` means that the Queue refused it before delivery.
   */
  readonly outcome: TSettleOutcome;
  /**
   * @summary Why the packet did not complete, or `null`.
   */
  readonly reason: string | null;
  /**
   * @summary The full fingerprint trail of the packet.
   */
  readonly trail: IFingerprintTrail;
}

/**
 * @summary The Queue's state: counters.
 *
 * @example
 * Example 1: A quiet queue
 * ```ts
 * // { depth: 0, inFlight: 0, retrying: 0, deadLetters: 0, completed: 42, failed: 0, rejected: 0, duplicates: 0 }
 * ```
 *
 * @example
 * Example 2: Showing a backlog
 * ```ts
 * if (state.getSnapshot().depth! > 100) showBacklogNotice();
 * ```
 *
 * @public
 */
export interface IQueueData {
  /**
   * @summary The number of waiting packets, including the packets that wait to retry.
   */
  depth: number;
  /**
   * @summary The number of packets that the Queue delivers now.
   */
  inFlight: number;
  /**
   * @summary The number of packets that wait to retry.
   */
  retrying: number;
  /**
   * @summary The number of dead letters in memory.
   */
  deadLetters: number;
  /**
   * @summary The number of packets that completed.
   */
  completed: number;
  /**
   * @summary The number of packets that the target or a subscriber refused.
   */
  failed: number;
  /**
   * @summary The number of packets that the Queue refused.
   */
  rejected: number;
  /**
   * @summary The number of envelopes from other tabs that the Queue dropped as repeats.
   */
  duplicates: number;
}

/**
 * @summary The Queue's control interface.
 *
 * @description
 * `replay(messageId)` sends a dead letter again; `bindDeadLetterSink(sink)`
 * writes buffered and future dead letters to a sink (with Storage, the Queue binds it itself);
 * `unbindDeadLetterSink()` goes back to buffering; `observe(observer)` calls
 * `observer` with every settled packet (the `trails` view keeps only the last
 * ones, so a log must observe) and returns the function that stops it;
 * `ingest(envelope)` admits a Window or Global broadcast from another tab
 * (resolving `false` for a repeat), starting a new span on its trace.
 * Views: `state` (counters),
 * `trails` (recently settled packets) and `deadLetters`.
 *
 * @example
 * Example 1: Sending dead letters to your own log (with `persistDeadLetters: false`)
 * ```ts
 * await queue.commands.bindDeadLetterSink((letter) => myLog.write(letter));
 * ```
 *
 * @example
 * Example 2: Watching the queue in a debug panel
 * ```ts
 * queue.views.state.subscribe(() => render(queue.views.state.getSnapshot()));
 * ```
 *
 * @public
 */
export interface IQueueControl {
  /**
   * @summary The commands of the Queue.
   */
  readonly commands: {
    /**
     * @summary Sends a dead letter again.
     * @description The Queue removes the letter, drops its time to live, and
     * routes it again. The result shows in `trails`, and in `deadLetters` if it fails again.
     * @example
     * Replaying all dead letters after an outage
     * ```ts
     * for (const letter of views.deadLetters.getSnapshot()) commands.replay(letter.envelope.metadata.messageId);
     * ```
     * @param {string} messageId The id of the dead letter.
     * @returns {boolean} `true` when the letter was found and sent again.
     */
    replay(messageId: string): boolean;
    /**
     * @summary Sends the buffered and the future dead letters to a sink.
     * @description Storage binds a sink from M6. If the sink throws while the
     * buffer drains, the Queue goes back to buffering and the promise rejects.
     * @example
     * Persisting dead letters
     * ```ts
     * await commands.bindDeadLetterSink((letter) => myLog.write(letter));
     * ```
     * @param {(letter: IDeadLetter) => void | Promise<void>} sink Receives each dead letter.
     * @returns {Promise<void>} Resolves after the buffer drains.
     */
    bindDeadLetterSink(sink: (letter: IDeadLetter) => void | Promise<void>): Promise<void>;
    /**
     * @summary Stops the sink. New dead letters go to the buffer again.
     * @example
     * Unbinding when Storage stops
     * ```ts
     * commands.unbindDeadLetterSink();
     * ```
     */
    unbindDeadLetterSink(): void;
    /**
     * @summary Calls an observer with each settled packet.
     * @description The `trails` view keeps only the last packets. Use this
     * command to see each packet, as the Logger does.
     * @example
     * Archiving every settled packet
     * ```ts
     * const stop = commands.observe((settled) => archive(settled));
     * ```
     * @param {(settled: ISettledPacket) => void} observer Called with each settled packet.
     * @returns {() => void} Stops the observer.
     */
    observe(observer: (settled: ISettledPacket) => void): () => void;
    /**
     * @summary Admits a Window or Global broadcast from another tab.
     * @description The Queue drops a repeat, starts a new span on the same
     * trace, and fans the broadcast out in remote mode. The Window transport calls it.
     * @example
     * Handing envelopes from the hub to the Queue
     * ```ts
     * client.onEnvelope((envelope) => void commands.ingest(envelope));
     * ```
     * @param {IPacketEnvelope} envelope The envelope from the other tab.
     * @returns {Promise<boolean>} `true` after the fan-out, `false` for a repeat.
     * @throws {QueueRejectedError} For a request or a Page or Tab broadcast (`scope`), or when the Queue refuses it.
     */
    ingest(envelope: IPacketEnvelope): Promise<boolean>;
  };
  /**
   * @summary The views of the Queue.
   */
  readonly views: {
    /**
     * @summary The counters of the Queue.
     */
    readonly state: IView<IQueueData>;
    /**
     * @summary The last settled packets, oldest first.
     * @description The view keeps `trailHistory` packets.
     */
    readonly trails: IView<readonly ISettledPacket[]>;
    /**
     * @summary The dead letters in memory, oldest first.
     */
    readonly deadLetters: IView<readonly IDeadLetter[]>;
  };
}

/**
 * @summary The part of a Storage collection that the Queue uses.
 * @description The Queue does not import `@webkrnl/storage`. Any control
 * with this shape works.
 * @template T The type of the values.
 * @public
 */
export interface IStoredCollection<T> {
  /**
   * @summary Writes a value.
   * @example
   * Writing
   * ```ts
   * await collection.set(letter.envelope.metadata.messageId, letter);
   * ```
   * @param {string} key The key.
   * @param {T} value The value.
   * @returns {Promise<void>} Resolves when the value is stored.
   */
  set(key: string, value: T): Promise<void>;
  /**
   * @summary Deletes a value.
   * @example
   * Deleting after a replay
   * ```ts
   * await collection.delete(messageId);
   * ```
   * @param {string} key The key.
   * @returns {Promise<void>} Resolves when the value is deleted.
   */
  delete(key: string): Promise<void>;
  /**
   * @summary Returns all the entries, oldest first.
   * @example
   * Loading after a reload
   * ```ts
   * const letters = (await collection.entries()).map((entry) => entry.value);
   * ```
   * @returns {Promise<Array<{ key: string; value: T }>>} The entries.
   */
  entries(): Promise<Array<{ key: string; value: T }>>;
  /**
   * @summary Deletes every value. The Queue calls it on sign-out (ARCHITECTURE §5.1).
   * @example
   * On sign-out
   * ```ts
   * await collection.clear();
   * ```
   * @returns {Promise<void>} Resolves when the values are deleted.
   */
  clear(): Promise<void>;
}

/**
 * @summary The part of the Storage control that the Queue and the Logger use.
 * @example
 * Example 1: Watching Storage
 * ```ts
 * ctx.watch<ICollectionSource>('storage', (storage) => storage?.commands.collection({ name: 'x' }));
 * ```
 * @example
 * Example 2: A fake for a test
 * ```ts
 * const source: ICollectionSource = { commands: { collection: () => memoryCollection() }, views: {} };
 * ```
 * @public
 */
export interface ICollectionSource extends IControlInterface {
  /**
   * @summary The commands that the Queue uses.
   */
  readonly commands: {
    /**
     * @summary Returns a collection.
     * @example
     * Getting the collection of dead letters
     * ```ts
     * storage.commands.collection<IDeadLetter>({ name: DEAD_LETTER_COLLECTION, maxEntries: 100 });
     * ```
     * @param definition The name and the largest number of entries.
     * @returns {IStoredCollection<T>} The collection.
     */
    collection<T>(definition: { name: string; maxEntries?: number }): IStoredCollection<T>;
  };
}
