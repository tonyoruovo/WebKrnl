import type { IView } from '../state';
import type { IPortLike } from '../transport';

import type { WorkerBudget } from './processor';
import type {
  FAILOVER_TRIGGERS,
  HOST_KINDS,
  PROCESSOR_JOBS,
  SCHEDULER_KINDS,
  TASK_PRIORITIES,
} from './processor.const';
import type { HostFailureError } from './processor.error';
import type { createHost } from './processor.utils';

/**
 * @summary Why a host was given up.
 * @description
 * The four triggers of ARCHITECTURE §8.3 (`unavailable`, `error`,
 * `handshake-timeout`, `heartbeat-missed`), plus `budget`: the worker budget
 * was used up, so the host was skipped without being tried.
 *
 * @public
 */
export type TFailoverTrigger = (typeof FAILOVER_TRIGGERS)[number];

/**
 * @summary Where a processor runs.
 * @description
 * - `shared`: a `SharedWorker`, shared by every tab of the origin.
 * - `dedicated`: a `Worker` owned by this tab.
 * - `virtual`: main-thread tasks. Always available; the last-resort fallback.
 *
 * @public
 */
export type THostKind = (typeof HOST_KINDS)[number];

/**
 * @summary What a processor does with packets (ARCHITECTURE §8.4).
 * @description
 * - `sink`: consumes and updates state; emits nothing.
 * - `scheduler`: orders internal work and outgoing packets, 1-to-1.
 * - `notifier`: emits broadcasts.
 *
 * @public
 */
export type TProcessorJob = (typeof PROCESSOR_JOBS)[number];

/**
 * @summary Prioritized Task Scheduling priorities.
 * @description Only honoured by the native `scheduler.postTask`; the fallbacks ignore it.
 * @public
 */
export type TTaskPriority = (typeof TASK_PRIORITIES)[number];
export type TSchedulerKind = (typeof SCHEDULER_KINDS)[number];

/**
 * @summary A place where one processor runs.
 *
 * @description
 * `start` brings the host up (loading the module or starting the worker),
 * `call` runs one message, `onPost` receives the processor's one-way
 * messages, `onFailure` reports a failure after start, and `stop` shuts it
 * down. A `virtual` host never fails over; physical hosts do.
 *
 * {@linkcode VirtualHost} and {@linkcode WorkerHost} implement it; a
 * `ProcessorRunner` drives them. Tests implement it to script failures.
 *
 * @example
 * Example 1: Driving a host
 * ```ts
 * await host.start();
 * const result = await host.call(input);
 * await host.stop();
 * ```
 *
 * @example
 * Example 2: A scripted host for tests
 * ```ts
 * const flaky: IHost<number, number> = {
 *   kind: 'dedicated',
 *   start: async () => {},
 *   call: async () => { throw new HostFailureError('dedicated', 'error', 'scripted'); },
 *   onPost: () => () => {},
 *   onFailure: () => () => {},
 *   stop: async () => {},
 * };
 * ```
 *
 * @template In The message type.
 * @template Out The result type.
 * @public
 */
export interface IHost<In = unknown, Out = unknown> {
  /**
   * @summary The kind of host: where it runs the processor.
   */
  readonly kind: THostKind;
  /**
   * @summary Starts the host.
   * @description A worker host makes its worker and waits for the handshake.
   * The virtual host loads the module and calls `setup`.
   * @example
   * Starting a host before the first call
   * ```ts
   * await host.start();
   * ```
   * @returns {Promise<void>} Resolves when the host can take calls.
   * @throws {HostFailureError} When the host cannot start.
   */
  start(): Promise<void>;
  /**
   * @summary Runs one message on the processor.
   * @example
   * Running a job
   * ```ts
   * const total = await host.call({ items: [1, 2, 3] });
   * ```
   * @param {In} message The message.
   * @returns {Promise<Out>} The result of the processor.
   * @throws {HostFailureError} When the host fails during the call.
   */
  call(message: In): Promise<Out>;
  /**
   * @summary Listens to the one-way messages of the processor.
   * @example
   * Showing progress
   * ```ts
   * const stop = host.onPost((message) => render(message));
   * ```
   * @param {(message: unknown) => void} listener Called with each message.
   * @returns {() => void} Stops the listener.
   */
  onPost(listener: (message: unknown) => void): () => void;
  /**
   * @summary Listens to a failure of the host after it started.
   * @description The host calls the listener one time at most. The runner uses it to fail over.
   * @example
   * Failing over
   * ```ts
   * host.onFailure((error) => void failover(error.trigger));
   * ```
   * @param {(error: HostFailureError) => void} listener Called with the failure.
   * @returns {() => void} Stops the listener.
   */
  onFailure(listener: (error: HostFailureError) => void): () => void;
  /**
   * @summary Stops the host.
   * @description A worker host ends its worker. The virtual host calls `teardown`.
   * @example
   * Stopping at teardown
   * ```ts
   * await host.stop();
   * ```
   * @returns {Promise<void>} Resolves when the host stopped.
   */
  stop(): Promise<void>;
}

/**
 * @summary Options for a {@linkcode WorkerHost}.
 *
 * @example
 * Example 1: A shared host with the default heartbeat
 * ```ts
 * const options: IWorkerHostOptions = { processorId: 'crypto' };
 * ```
 *
 * @example
 * Example 2: A dedicated host with a heartbeat and a short handshake
 * ```ts
 * const options: IWorkerHostOptions = {
 *   processorId: 'sync',
 *   handshakeTimeoutMs: 2_000,
 *   heartbeat: { intervalMs: 1_000, timeoutMs: 500 },
 * };
 * ```
 *
 * @public
 */
export interface IWorkerHostOptions {
  /**
   * @summary The id of the processor.
   * @description The host sends it in the handshake, so the worker can load the right module.
   */
  readonly processorId: string;
  /**
   * @summary The longest time for the worker to answer the handshake, in milliseconds.
   * @description The default is 5000.
   */
  readonly handshakeTimeoutMs?: number;
  /**
   * @summary The heartbeat of the worker, or `false` for none.
   * @description By default, shared hosts have a heartbeat and dedicated hosts do not.
   */
  readonly heartbeat?: IHeartbeatOptions | false;
  /**
   * @summary The configuration for `setup`, sent in the `hello` handshake (ARCHITECTURE §8.7).
   */
  readonly config?: unknown;
}

/**
 * @summary A function as plain data.
 *
 * @example
 * Example 1: An arrow function
 * ```ts
 * // { __portable: 'function', id: 'fn-1', name: 'byDate', source: '(a, b) => a.time - b.time' }
 * ```
 *
 * @example
 * Example 2: Checking for one
 * ```ts
 * isPortableFunction(value); // true for the shape above
 * ```
 *
 * @public
 */
export interface IPortableFunction {
  /**
   * @summary The tag of a portable function. Its value is always `'function'`.
   */
  readonly __portable: 'function';
  /**
   * @summary The id of the function in the registry of the realm that made it.
   */
  readonly id: string;
  /**
   * @summary The name of the function, for error messages.
   */
  readonly name: string;
  /**
   * @summary The source text of the function, as an expression.
   */
  readonly source: string;
}

/**
 * @summary The processor's view of its host.
 *
 * @description
 * Tells the processor which `host` it is on, whether the current slice has
 * used its budget (`shouldYield`), lets it give the thread back
 * (`yield`), and lets it send one-way messages to its unit (`post`).
 *
 * Every `setup` and `handle` call receives one. On the main thread,
 * respecting `shouldYield` is what keeps a processor from causing jank.
 *
 * @example
 * Example 1: Yielding in a long loop
 * ```ts
 * for (const row of rows) {
 *   index(row);
 *   if (scope.shouldYield()) await scope.yield();
 * }
 * ```
 *
 * @example
 * Example 2: Reporting progress
 * ```ts
 * scope.post({ progress: done / total });
 * ```
 *
 * @public
 */
export interface IProcessorScope {
  /**
   * @summary The host that runs the processor: `shared`, `dedicated` or `virtual`.
   */
  readonly host: THostKind;
  /**
   * @summary Tells if the current slice used its time budget (ARCHITECTURE §8.6).
   * @description On a worker host it is always `false`. On the virtual host it
   * becomes `true` after `sliceBudgetMs`, so long work can give the main thread back.
   * @example
   * A loop that stays responsive
   * ```ts
   * for (const item of items) {
   *   work(item);
   *   if (scope.shouldYield()) await scope.yield();
   * }
   * ```
   * @returns {boolean} `true` when the processor should call `yield`.
   */
  shouldYield(): boolean;
  /**
   * @summary Gives the thread back, then continues with a new slice.
   * @example
   * Yielding between batches
   * ```ts
   * await scope.yield();
   * ```
   * @returns {Promise<void>} Resolves when the new slice starts.
   */
  yield(): Promise<void>;
  /**
   * @summary Sends a one-way message to the unit that owns the processor.
   * @description A `Notifier` job uses it for its output. The message must be structured-cloneable.
   * @example
   * Reporting progress
   * ```ts
   * scope.post({ progress: done / total });
   * ```
   * @param {unknown} message The message.
   */
  post(message: unknown): void;
}

/**
 * @summary A processor: the same module on every host.
 *
 * @description
 * `handle` receives one structured-cloneable message and returns (or resolves
 * with) the result. Optional `setup` runs once when the host starts, and
 * optional `teardown` when it stops.
 *
 * Write it once, usually with {@linkcode defineProcessor}, and reference it
 * from both a {@linkcode IProcessorDef}'s `load` and a worker entry file.
 *
 * @example
 * Example 1: A pure transformation
 * ```ts
 * const upper: IProcessorModule<string, string> = { handle: (text) => text.toUpperCase() };
 * ```
 *
 * @example
 * Example 2: With setup and teardown
 * ```ts
 * let index: SearchIndex;
 * const search: IProcessorModule<string, string[]> = {
 *   setup: async () => { index = await buildIndex(); },
 *   handle: (query) => index.search(query),
 *   teardown: () => index.dispose(),
 * };
 * ```
 *
 * @template In The message type.
 * @template Out The result type.
 * @public
 */
export interface IProcessorModule<In = unknown, Out = unknown> {
  /**
   * @summary Prepares the processor. The host calls it one time, when it starts.
   * @description `config` is the `config` of the processor definition
   * (ARCHITECTURE §8.7). A shared worker gets the config of the first tab that
   * connects. When `setup` throws, the host does not start and the runner
   * fails over to the next host: use this to refuse a host that cannot do the job.
   * @example
   * Example 1: Opening a cache
   * ```ts
   * setup: async () => void (cache = await caches.open('thumbnails')),
   * ```
   * @example
   * Example 2: Refusing a host without IndexedDB
   * ```ts
   * setup: (scope, config) => {
   *   if (typeof indexedDB === 'undefined') throw new Error('No IndexedDB on this host.');
   *   database = (config as { database: string }).database;
   * },
   * ```
   * @param {IProcessorScope} scope The scope of the processor.
   * @param {unknown} [config] The configuration from the processor definition.
   * @returns {void | Promise<void>} Resolves when the processor is ready.
   */
  setup?(scope: IProcessorScope, config?: unknown): void | Promise<void>;
  /**
   * @summary Handles one message and returns the result.
   * @description The message and the result must be structured-cloneable,
   * because they can cross a worker boundary.
   * @example
   * Adding numbers
   * ```ts
   * handle: ({ items }) => items.reduce((sum, n) => sum + n, 0),
   * ```
   * @param {In} message The message.
   * @param {IProcessorScope} scope The scope of the processor.
   * @returns {Out | Promise<Out>} The result.
   */
  handle(message: In, scope: IProcessorScope): Out | Promise<Out>;
  /**
   * @summary Releases what `setup` got. The host calls it when it stops.
   * @example
   * Closing a database
   * ```ts
   * teardown: () => db.close(),
   * ```
   * @returns {void | Promise<void>} Resolves when the processor is released.
   */
  teardown?(): void | Promise<void>;
}

/**
 * @summary Heartbeat settings for a physical host.
 *
 * @description
 * The host pings the worker every `intervalMs`; a ping unanswered after
 * `timeoutMs` fails the host with the `heartbeat-missed` trigger.
 *
 * @example
 * Example 1: A tighter heartbeat for a latency-sensitive worker
 * ```ts
 * heartbeat: { dedicated: { intervalMs: 1_000, timeoutMs: 500 } },
 * ```
 *
 * @example
 * Example 2: Turning the shared-host heartbeat off
 * ```ts
 * heartbeat: { shared: false },
 * ```
 *
 * @public
 */
export interface IHeartbeatOptions {
  /**
   * @summary The time between two pings, in milliseconds.
   */
  readonly intervalMs: number;
  /**
   * @summary The longest time to wait for the answer to a ping, in milliseconds.
   * @description A ping without an answer in this time is a missed heartbeat,
   * and the runner fails over to the next host.
   */
  readonly timeoutMs: number;
}

/**
 * @summary How a unit declares a processor.
 *
 * @description
 * Names the processor (`id`) and its `job`, lists its `hosts` in order of
 * preference (ending with `virtual`), and says how to get the module on each:
 * `load` for the virtual host, and `dedicated` and `shared` worker factories
 * for physical hosts. `handshakeTimeoutMs` and `heartbeat` tune failure
 * detection.
 *
 * Units list these in `processors`. The kernel starts them before the
 * unit's `init`, on the first host that works, and moves them down the list
 * when a host fails. The factories must be written at the definition site
 * with `new Worker(new URL(..., import.meta.url))`, because that literal
 * pattern is what bundlers detect.
 *
 * @example
 * Example 1: Shared first, then dedicated, then the main thread
 * ```ts
 * const crypto: IProcessorDef<CryptoRequest, CryptoResult> = {
 *   id: 'crypto',
 *   job: 'sink',
 *   hosts: ['shared', 'dedicated', 'virtual'],
 *   load: () => import('./crypto.processor').then((m) => m.crypto),
 *   shared: () => new SharedWorker(new URL('./crypto.worker.ts', import.meta.url), { type: 'module', name: 'crypto' }),
 *   dedicated: () => new Worker(new URL('./crypto.worker.ts', import.meta.url), { type: 'module' }),
 * };
 * ```
 *
 * @example
 * Example 2: Main thread only
 * ```ts
 * const format: IProcessorDef<string, string> = {
 *   id: 'format',
 *   job: 'sink',
 *   hosts: ['virtual'],
 *   load: async () => ({ handle: (text) => text.trim() }),
 * };
 * ```
 *
 * @template In The message type.
 * @template Out The result type.
 * @public
 */
export interface IProcessorDef<In = unknown, Out = unknown> {
  /**
   * @summary The id of the processor. It must be unique in the unit.
   * @description The unit gets the processor with `ctx.processor(id)`.
   */
  readonly id: string;
  /**
   * @summary What the processor does with packets (ARCHITECTURE §8.4).
   */
  readonly job: TProcessorJob;
  /**
   * @summary The hosts to try, in order of preference.
   * @description The list must end with `virtual`, which is always available
   * (ARCHITECTURE §8.3). The runner fails over along this list.
   */
  readonly hosts: readonly THostKind[];
  /**
   * @summary Loads the module for the virtual host.
   * @description Use a dynamic `import()`, so the module loads only when the virtual host runs.
   */
  readonly load: () => Promise<IProcessorModule<In, Out>>;
  /**
   * @summary Makes the dedicated worker.
   * @description Write it as a literal, so bundlers find the worker file:
   * `() => new Worker(new URL('./x.worker.ts', import.meta.url), { type: 'module' })`.
   */
  readonly dedicated?: () => Worker;
  /**
   * @summary Makes the shared worker.
   * @description Write it as a literal, as for `dedicated`, with `SharedWorker`.
   */
  readonly shared?: () => SharedWorker;
  /**
   * @summary The longest time for a worker to answer the handshake, in milliseconds.
   * @description After this time, the runner fails over to the next host.
   * Without it, the kernel option `processors.handshakeTimeoutMs` applies,
   * then the default of 5000 (ARCHITECTURE §8.3).
   */
  readonly handshakeTimeoutMs?: number;
  /**
   * @summary The configuration that every host gives to `setup` (ARCHITECTURE §8.7).
   * @description The value must be structured-cloneable, because a worker
   * host sends it in the handshake. Without it, `setup` gets `undefined`.
   */
  readonly config?: unknown;
  /**
   * @summary The heartbeat for worker hosts.
   * @description By default, shared hosts use `DEFAULT_SHARED_HEARTBEAT`
   * and dedicated hosts have no heartbeat. Use `false` to turn a heartbeat off.
   */
  readonly heartbeat?: {
    /**
     * @summary The heartbeat for a shared worker, or `false` for none.
     */
    readonly shared?: IHeartbeatOptions | false;
    /**
     * @summary The heartbeat for a dedicated worker, or `false` for none.
     */
    readonly dedicated?: IHeartbeatOptions | false;
  };
}

/**
 * @summary A processor's current host and the failovers so far.
 *
 * @description
 * `host` is the running host (`null` before start, after stop, or when no
 * host could start). `failovers` lists every host given up, in order, with
 * its {@linkcode TFailoverTrigger} and message, including hosts skipped for
 * the worker budget.
 *
 * @example
 * Example 1: Healthy on a dedicated worker
 * ```ts
 * // { host: 'dedicated', failovers: [] }
 * ```
 *
 * @example
 * Example 2: Fell back to the main thread
 * ```ts
 * // { host: 'virtual', failovers: [{ host: 'dedicated', trigger: 'heartbeat-missed', message: '...' }] }
 * ```
 *
 * @public
 */
export interface IProcessorStatus {
  /**
   * @summary The host that runs the processor now, or `null` before start and after stop.
   */
  readonly host: THostKind | null;
  /**
   * @summary Each host that the runner gave up, oldest first.
   */
  readonly failovers: readonly {
    /**
     * @summary The host that the runner gave up.
     */
    readonly host: THostKind;
    /**
     * @summary The failover trigger: why the host was given up.
     */
    readonly trigger: TFailoverTrigger;
    /**
     * @summary The details of the failure.
     */
    readonly message: string;
  }[];
}

/**
 * @summary What a unit holds for one of its processors (`ctx.processor(id)`).
 *
 * @description
 * `call` runs one message on the current host (re-running it on the next
 * host if the current one fails), `onPost` receives the processor's one-way
 * messages, and `status` is a {@linkcode IView} of the
 * {@linkcode IProcessorStatus}.
 *
 * Units get it from `ctx.processor(id)`; it hides which host is running.
 *
 * @example
 * Example 1: Calling a processor
 * ```ts
 * const total = await ctx.processor<number[], number>('sum').call([1, 2, 3]);
 * ```
 *
 * @example
 * Example 2: Forwarding a notifier's posts as broadcasts
 * ```ts
 * ctx.processor('watcher').onPost((change) => ctx.port.send({ eventId: 'storage:changed', payload: change }));
 * ```
 *
 * @template In The message type.
 * @template Out The result type.
 * @public
 */
export interface IProcessorHandle<In = unknown, Out = unknown> {
  /**
   * @summary The id of the processor.
   */
  readonly id: string;
  /**
   * @summary The current host and the failovers until now, as a view.
   */
  readonly status: IView<IProcessorStatus>;
  /**
   * @summary Runs one message on the current host.
   * @description When the current host fails during the call, the runner
   * fails over and runs the message again on the next host. A job must
   * therefore be safe to run more than one time.
   * @example
   * Running a job
   * ```ts
   * const total = await ctx.processor<{ items: number[] }, number>('sum').call({ items });
   * ```
   * @param {In} message The message.
   * @returns {Promise<Out>} The result of the processor.
   * @throws {ProcessorStartError} When no host can run the processor.
   */
  call(message: In): Promise<Out>;
  /**
   * @summary Listens to the one-way messages of the processor.
   * @description The listener stays attached after a failover.
   * @example
   * Showing progress
   * ```ts
   * const stop = ctx.processor('import').onPost((message) => render(message));
   * ```
   * @param {(message: unknown) => void} listener Called with each message.
   * @returns {() => void} Stops the listener.
   */
  onPost(listener: (message: unknown) => void): () => void;
}

/**
 * @summary Options shared by every {@linkcode ProcessorRunner}.
 *
 * @description
 * The `scheduler` for virtual hosts (default: a new one), the worker
 * `budget` (default: one per process, sized for the device), the virtual
 * hosts' `sliceBudgetMs` (default 5), the worker hosts' `handshakeTimeoutMs`
 * (default 5000, when the definition does not set one), and `createHost`,
 * which replaces host creation in tests.
 *
 * Pass them to the kernel as `processors`; every unit's runners share them.
 *
 * @example
 * Example 1: Sharing settings across the platform
 * ```ts
 * new Kernel(subsystems, { processors: { budget: new IWorkerBudget(2), sliceBudgetMs: 8 } });
 * ```
 *
 * @example
 * Example 2: Scripted hosts in a test
 * ```ts
 * new ProcessorRunner(def, { createHost: (kind) => scriptedHost(kind) });
 * ```
 *
 * @public
 */
export interface IProcessorRunnerOptions {
  /**
   * @summary Runs the tasks of virtual hosts.
   * @description The default is a scheduler from {@linkcode createScheduler}.
   */
  readonly scheduler?: IScheduler;
  /**
   * @summary Limits the number of physical workers.
   * @description The default budget has one worker fewer than the device has cores.
   */
  readonly budget?: WorkerBudget;
  /**
   * @summary The slice budget of virtual hosts, in milliseconds (ARCHITECTURE §8.6).
   * @description The default is 5.
   */
  readonly sliceBudgetMs?: number;
  /**
   * @summary The handshake timeout of worker hosts, in milliseconds (ARCHITECTURE §8.3).
   * @description It applies to each processor that does not set its own
   * `handshakeTimeoutMs`. The default is 5000. `createTestPlatform` sets 30000.
   */
  readonly handshakeTimeoutMs?: number;
  /**
   * @summary Replaces the function that makes hosts.
   * @description Tests use it to give fake hosts.
   */
  readonly createHost?: typeof createHost;
}

/**
 * @summary Runs work as separate tasks on the main thread.
 *
 * @description
 * `postTask` runs a function in a new task and resolves with its result (or
 * rejects with what it throws). `yield` gives the thread back to the browser,
 * then resolves. `idle` runs a function when the browser is idle. `kind`
 * reports which primitive backs `postTask`.
 *
 * Virtual hosts use it to run processor messages and to yield between
 * slices. Units can use it for their own main-thread work.
 *
 * @example
 * Example 1: Low-priority work
 * ```ts
 * await scheduler.postTask(() => prefetchThumbnails(), 'background');
 * ```
 *
 * @example
 * Example 2: Deferring to idle time
 * ```ts
 * await scheduler.idle(() => compactCache());
 * ```
 *
 * @public
 * @see {@linkcode createScheduler}
 */
export interface IScheduler {
  /**
   * @summary The browser feature that `postTask` uses.
   * @description `postTask` is the Prioritized Task Scheduling API.
   * `message-channel` and `timeout` are fallbacks for browsers without it.
   */
  readonly kind: TSchedulerKind;
  /**
   * @summary Runs `task` in a new task and resolves with its result.
   * @description Only the `postTask` kind uses `priority`. The fallbacks run tasks in order.
   * @example
   * Running work after the current task
   * ```ts
   * const result = await scheduler.postTask(() => compute(), 'background');
   * ```
   * @template T The result type.
   * @param {() => T | Promise<T>} task The work.
   * @param {TTaskPriority} [priority] The priority of the task.
   * @returns {Promise<T>} The result of `task`.
   */
  postTask<T>(task: () => T | Promise<T>, priority?: TTaskPriority): Promise<T>;
  /**
   * @summary Gives the thread back to the browser, then resolves.
   * @example
   * Yielding during long work
   * ```ts
   * await scheduler.yield();
   * ```
   * @returns {Promise<void>} Resolves in a later task.
   */
  yield(): Promise<void>;
  /**
   * @summary Runs `task` when the browser is idle.
   * @description Without `requestIdleCallback`, the task runs in a later task.
   * @example
   * Cleaning a cache at idle time
   * ```ts
   * void scheduler.idle(() => cache.prune());
   * ```
   * @template T The result type.
   * @param {() => T | Promise<T>} task The work.
   * @returns {Promise<T>} The result of `task`.
   */
  idle<T>(task: () => T | Promise<T>): Promise<T>;
}
/**
 * @summary The Prioritized Task Scheduling API, where the browser has it.
 */
export interface ISchedulerHost {
  /**
   * @summary Runs a task with a priority.
   * @template T The result type.
   * @param {() => T} task The work.
   * @param {object} [options] The `priority` of the task.
   * @returns {Promise<T>} The result of `task`.
   */
  postTask?<T>(task: () => T, options?: { priority?: TTaskPriority }): Promise<T>;
  /**
   * @summary Gives the thread back to the browser.
   * @returns {Promise<void>} Resolves in a later task.
   */
  yield?(): Promise<void>;
}

/**
 * @summary The globals the scheduler looks for.
 *
 * @description
 * The native `scheduler` (Prioritized Task Scheduling API), `MessageChannel`,
 * `requestIdleCallback` and `setTimeout`. Defaults to `globalThis`; tests
 * pass a narrower object to force a fallback.
 *
 * @example
 * Example 1: Forcing the MessageChannel fallback
 * ```ts
 * const scheduler = createScheduler({ MessageChannel, setTimeout });
 * scheduler.kind; // 'message-channel'
 * ```
 *
 * @example
 * Example 2: Forcing the setTimeout fallback
 * ```ts
 * createScheduler({ setTimeout }).kind; // 'timeout'
 * ```
 *
 * @public
 */
export interface ISchedulerEnvironment {
  /**
   * @summary The Prioritized Task Scheduling API (`globalThis.scheduler`), the first choice.
   */
  readonly scheduler?: ISchedulerHost;
  /**
   * @summary The `MessageChannel` constructor, for the first fallback.
   */
  readonly MessageChannel?: typeof MessageChannel;
  /**
   * @summary Runs a callback when the browser is idle, where the browser has it.
   */
  readonly requestIdleCallback?: (callback: () => void) => unknown;
  /**
   * @summary Runs a callback after a delay. The last fallback.
   */
  readonly setTimeout: (callback: () => void, ms?: number) => unknown;
}

/**
 * @summary The parts of a worker global scope that {@linkcode serveProcessor} uses.
 *
 * @description
 * A dedicated worker scope is used as a port. A shared worker scope (which
 * has `onconnect`) provides one port per connecting tab through `connect`
 * events. Tests pass a fake scope.
 *
 * @example
 * Example 1: The real scope, inside a worker
 * ```ts
 * serveProcessor(module, { scope: self as unknown as TWorkerScopeLike });
 * ```
 *
 * @example
 * Example 2: A MessagePort as a fake dedicated scope in a test
 * ```ts
 * const { port1, port2 } = new MessageChannel();
 * serveProcessor(module, { scope: port2 as unknown as TWorkerScopeLike });
 * ```
 *
 * @public
 */
export type TWorkerScopeLike = IPortLike & {
  /**
   * @summary Listens to the connections of a shared worker.
   * @description Each `connect` event carries the port of one new client in `event.ports[0]`.
   * @param {'connect'} type The event type.
   * @param {(event: MessageEvent) => void} listener Called for each connection.
   */
  addEventListener(type: 'connect', listener: (event: MessageEvent) => void): void;
};
