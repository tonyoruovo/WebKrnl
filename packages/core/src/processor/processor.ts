/**
 * @fileoverview
 * @summary The processor contract: one message-handler module, runnable on any host.
 * @description
 * Implements docs/ARCHITECTURE.md §8.1 and §8.6. A processor module does not
 * know which thread it runs on: the virtual host loads it on the main thread,
 * and a worker entry file serves the same module with `serveProcessor`
 * (`@webkrnl/core/worker`).
 *
 * ```text
 *   sum.processor.ts  -- defineProcessor({ handle })
 *        |                       |
 *        | load()                | import
 *        v                       v
 *   VirtualHost (main thread)   sum.worker.ts -- serveProcessor(module)
 *                                     ^
 *                                     | new Worker(new URL('./sum.worker.ts', import.meta.url))
 *                               IProcessorDef.dedicated / .shared
 *   ```
 *
 * @example
 * A processor that stays within its slice budget
 * ```ts
 * import { defineProcessor } from '@webkrnl/core';
 *
 * export const sum = defineProcessor<number[], number>({
 *   async handle(items, scope) {
 *     let total = 0;
 *     for (const item of items) {
 *       total += item;
 *       if (scope.shouldYield()) await scope.yield();
 *     }
 *     return total;
 *   },
 * });
 * ```
 *
 * @example
 * Declaring it on a unit, with a dedicated worker and the virtual fallback
 * ```ts
 * processors: [
 *   {
 *     id: 'sum',
 *     job: 'sink',
 *     hosts: ['dedicated', 'virtual'],
 *     load: () => import('./sum.processor').then((m) => m.sum),
 *     dedicated: () => new Worker(new URL('./sum.worker.ts', import.meta.url), { type: 'module' }),
 *   },
 * ],
 * ```
 *
 * @throws {ProcessorDefinitionError} From {@linkcode validateProcessorDef} for an invalid definition.
 * @author MathAid
 */

import { DOM_EVENT } from '../shared/shared.const';
import { every } from '../shared/shared.io';
import { createStore } from '../state';
import type { IView } from '../state/state.types';
import { RpcEndpoint, RpcTimeoutError } from '../transport';
import type { IPortLike } from '../transport/transport.types';

import { DEFAULT_HEARTBEAT, HOST_KIND } from './processor.const';
import { HostFailureError, ProcessorStartError, ProcessorNotRunningError } from './processor.error';
import { deviceCores } from './processor.io';
import { validateProcessorDef } from './processor.schema';
import type {
  IHeartbeatOptions,
  IHost,
  IProcessorDef,
  IProcessorHandle,
  IProcessorModule,
  IProcessorRunnerOptions,
  IProcessorStatus,
  IScheduler,
  IWorkerHostOptions,
  TFailoverTrigger,
  THostKind,
} from './processor.types';
import { createScheduler, createSliceScope } from './processor.utils';

/**
 * @summary Counts physical workers against a limit.
 *
 * @description
 * `tryAcquire` takes a slot for a dedicated worker, or for a shared worker
 * key (several acquisitions of the same shared key share one slot), and
 * returns a release function, or `null` when the budget is used up. `used`
 * is the number of slots taken; `limit` is the maximum.
 *
 * Processor runners acquire a slot before starting a physical host. One
 * budget is shared by the whole platform, so workers stay bounded across
 * subsystems.
 *
 * @example
 * Example 1: Acquiring and releasing
 * ```ts
 * const budget = new WorkerBudget(2);
 * const release = budget.tryAcquire('dedicated', 'sync');
 * if (release) {
 *   // start the worker; call release() when it stops
 * }
 * ```
 *
 * @example
 * Example 2: Shared workers share a slot
 * ```ts
 * budget.tryAcquire('shared', 'storage');
 * budget.tryAcquire('shared', 'storage');
 * budget.used; // 1
 * ```
 *
 * @public
 */
export class WorkerBudget {
  #dedicated = 0;
  readonly #shared = new Map<string, number>();

  /**
   * @summary Creates a budget with a fixed limit.
   * @param {number} limit The maximum number of physical workers. An integer, at least 1.
   * @throws {RangeError} When `limit` is not an integer of at least 1.
   */
  constructor(
    /**
     * @summary The maximum number of physical workers that can run at the same time.
     * @description One shared worker counts one time, however many units use it.
     */
    readonly limit: number,
  ) {
    if (!Number.isInteger(limit) || limit < 1)
      throw new RangeError('The worker budget must be at least 1.');
  }

  /**
   * @summary Returns the budget for this device: one worker fewer than its cores, between 1 and `maxWorkers`.
   * @param {number} [maxWorkers=4] Upper bound.
   * @param {number} [hardwareConcurrency] Logical cores. Defaults to `navigator.hardwareConcurrency`, or 2.
   * @returns {WorkerBudget} The budget.
   */
  static forDevice(
    maxWorkers: number = 4,
    hardwareConcurrency: number = deviceCores() ?? 2,
  ): WorkerBudget {
    return new WorkerBudget(Math.min(Math.max(hardwareConcurrency - 1, 1), maxWorkers));
  }

  /**
   * @summary How many slots are taken.
   * @returns {number} Dedicated workers plus distinct shared keys.
   */
  get used(): number {
    return this.#dedicated + this.#shared.size;
  }

  /**
   * @summary Takes a slot, if one is free.
   * @param {Exclude<THostKind, 'virtual'>} kind The worker kind.
   * @param {string} key Identifies the worker. Shared workers with the same key share a slot.
   * @returns {(() => void) | null} A function that releases the slot (safe to call twice), or `null` when the budget is used up.
   */
  tryAcquire(kind: Exclude<THostKind, 'virtual'>, key: string): (() => void) | null {
    if (kind === HOST_KIND.SHARED && this.#shared.has(key)) {
      this.#shared.set(key, this.#shared.get(key)! + 1);
    } else if (this.used >= this.limit) {
      return null;
    } else if (kind === HOST_KIND.SHARED) {
      this.#shared.set(key, 1);
    } else {
      this.#dedicated += 1;
    }

    let released = false;
    return () => {
      if (released) return;
      released = true;
      if (kind === HOST_KIND.DEDICATED) {
        this.#dedicated -= 1;
        return;
      }
      const count = this.#shared.get(key)! - 1;
      if (count === 0) this.#shared.delete(key);
      else this.#shared.set(key, count);
    };
  }
}

/**
 * @summary A listener set with an emitter.
 * @internal
 */
function listeners<T>() {
  const set = new Set<(value: T) => void>();
  return {
    add(listener: (value: T) => void) {
      set.add(listener);
      return () => void set.delete(listener);
    },
    emit(value: T) {
      for (const listener of [...set]) listener(value);
    },
  };
}

/**
 * @summary Runs the processor on the main thread, one task per message.
 *
 * @description
 * Loads the module with the definition's `load`, runs `setup`, and runs each
 * `call` as a separate scheduler task with a fresh slice. It never fails
 * over: it is the last resort for every processor.
 *
 * @example
 * Example 1: Running a processor without workers
 * ```ts
 * const host = new VirtualHost(async () => sum, createScheduler(), 5);
 * await host.start();
 * await host.call([1, 2, 3]); // 6
 * ```
 *
 * @example
 * Example 2: Receiving progress posts
 * ```ts
 * host.onPost((message) => updateProgress(message));
 * ```
 *
 * @template In The message type.
 * @template Out The result type.
 * @public
 */
export class VirtualHost<In, Out> implements IHost<In, Out> {
  /**
   * @summary The kind of host: always `'virtual'` (the main thread).
   */
  readonly kind = 'virtual';
  readonly #posts = listeners<unknown>();
  readonly #scope;
  #module: IProcessorModule<In, Out> | null = null;
  // Calls that are accepted and wait in the scheduler. stop() lets them finish first.
  readonly #pending = new Set<Promise<unknown>>();

  /**
   * @summary Creates a host for one module. The module loads in `start`.
   * @param {() => Promise<IProcessorModule<In, Out>>} load Loads the processor module.
   * @param {IScheduler} scheduler Runs each message as a task, and yields.
   * @param {number} sliceBudgetMs The slice budget (ARCHITECTURE §8.6).
   * @param {unknown} [config] The configuration for `setup` (ARCHITECTURE §8.7).
   */
  constructor(
    private readonly load: () => Promise<IProcessorModule<In, Out>>,
    private readonly scheduler: IScheduler,
    sliceBudgetMs: number,
    private readonly config?: unknown,
  ) {
    this.#scope = createSliceScope(HOST_KIND.VIRTUAL, scheduler, sliceBudgetMs, (m) =>
      this.#posts.emit(m),
    );
  }

  /**
   * @summary Loads the module and runs its `setup` with the configuration.
   * @returns {Promise<void>} Resolves once ready. Rejects with whatever `load` or `setup` throws.
   */
  async start(): Promise<void> {
    this.#module = await this.load();
    await this.#module.setup?.(this.#scope, this.config);
  }

  /**
   * @summary Runs one message as a main-thread task.
   * @param {In} message The message.
   * @returns {Promise<Out>} The result. Rejects when not started, or with what `handle` throws.
   */
  call(message: In): Promise<Out> {
    const module = this.#module;
    if (!module) return Promise.reject(new Error('The virtual host is not started.'));
    const task = this.scheduler.postTask(() => {
      this.#scope.startSlice();
      return module.handle(message, this.#scope);
    });
    this.#pending.add(task);
    const done = () => void this.#pending.delete(task);
    task.then(done, done);
    return task;
  }

  /**
   * @summary Listens to the processor's one-way messages.
   * @param {(message: unknown) => void} listener Receives each message.
   * @returns {() => void} Removes the listener.
   */
  onPost(listener: (message: unknown) => void): () => void {
    return this.#posts.add(listener);
  }

  /**
   * @summary Never fires: the main thread is the last resort and does not fail over.
   * @returns {() => void} A no-op unsubscribe function.
   */
  onFailure(): () => void {
    return () => {}; // the main thread is the last resort; it does not fail over
  }

  /**
   * @summary Runs the module's `teardown` and forgets the module.
   * @returns {Promise<void>} Resolves after teardown.
   */
  async stop(): Promise<void> {
    const module = this.#module;
    this.#module = null;
    // A call that was accepted before the stop runs before the teardown: a write is not lost.
    await Promise.allSettled([...this.#pending]);
    await module?.teardown?.();
  }
}

/**
 * @summary Runs the processor in a dedicated or shared worker.
 *
 * @description
 * Creates the worker with the definition's factory, performs the `hello`
 * handshake, then sends each `call` over the request/response protocol.
 * Watches for the four failover triggers; on the first one it terminates the
 * worker, rejects pending calls with a {@linkcode HostFailureError}, and
 * reports the failure. A worker `error` event it handles this way is marked
 * handled (`preventDefault`), so the page does not report it as uncaught.
 *
 * @example
 * Example 1: A dedicated worker
 * ```ts
 * const host = new WorkerHost('dedicated', () => new Worker(new URL('./sum.worker.ts', import.meta.url), { type: 'module' }), {
 *   processorId: 'sum',
 * });
 * await host.start();
 * ```
 *
 * @example
 * Example 2: Reacting to a failure
 * ```ts
 * host.onFailure((failure) => console.warn(`worker lost: ${failure.trigger}`));
 * ```
 *
 * @template In The message type.
 * @template Out The result type.
 * @public
 */
export class WorkerHost<In, Out> implements IHost<In, Out> {
  readonly #posts = listeners<unknown>();
  readonly #failures = listeners<HostFailureError>();
  #worker: Worker | SharedWorker | null = null;
  #endpoint: RpcEndpoint | null = null;
  #stopHeartbeat: () => void = () => {};
  #failure: HostFailureError | null = null;
  #onFailureDuringStart: ((error: HostFailureError) => void) | null = null;

  /**
   * @summary Creates a host for one worker. The worker starts in `start`.
   * @param {'dedicated' | 'shared'} kind The worker kind.
   * @param {() => Worker | SharedWorker} factory Makes the worker.
   * @param {IWorkerHostOptions} options The processor id, handshake timeout and heartbeat.
   */
  constructor(
    /**
     * @summary The kind of host: `'dedicated'` or `'shared'`.
     */
    readonly kind: Extract<THostKind, 'shared' | 'dedicated'>,
    private readonly factory: () => Worker | SharedWorker,
    private readonly options: IWorkerHostOptions,
  ) {}

  /**
   * @summary Creates the worker and completes the handshake.
   * @returns {Promise<void>} Resolves once the worker answered the handshake.
   * @throws {HostFailureError} `unavailable`, `error` or `handshake-timeout`.
   */
  async start(): Promise<void> {
    const constructorName = this.kind === HOST_KIND.DEDICATED ? 'Worker' : 'SharedWorker';
    if (typeof (globalThis as Record<string, unknown>)[constructorName] !== 'function') {
      throw new HostFailureError(
        this.kind,
        'unavailable',
        `${constructorName} is not available here.`,
      );
    }
    let worker: Worker | SharedWorker;
    try {
      worker = this.factory();
    } catch (cause) {
      throw new HostFailureError(this.kind, 'unavailable', 'The worker could not be created.', {
        cause,
      });
    }
    this.#worker = worker;
    const port = (this.kind === HOST_KIND.DEDICATED
      ? worker
      : (worker as SharedWorker).port) as unknown as IPortLike;

    worker.addEventListener(DOM_EVENT.ERROR, (event) => {
      // The host handles it by failing over, so the page does not report it as uncaught.
      event.preventDefault();
      this.#fail('error', (event as ErrorEvent).message || 'The worker reported an error.');
    });
    port.addEventListener(DOM_EVENT.MESSAGEERROR, () =>
      this.#fail('error', 'A message could not be deserialized.'),
    );

    const endpoint = new RpcEndpoint(port);
    this.#endpoint = endpoint;
    endpoint.onNote('post', (message) => this.#posts.emit(message));

    // The handshake fails on whichever comes first: a timeout or a failure event.
    const failedDuringStart = new Promise<never>((_, reject) => {
      this.#onFailureDuringStart = reject;
    });
    const timeoutMs = this.options.handshakeTimeoutMs ?? 5_000;
    try {
      await Promise.race([
        endpoint.request(
          'hello',
          { processor: this.options.processorId, config: this.options.config },
          { timeoutMs },
        ),
        failedDuringStart,
      ]);
    } catch (error) {
      if (error instanceof HostFailureError) throw error;
      const trigger = error instanceof RpcTimeoutError ? 'handshake-timeout' : 'error';
      const failure = this.#fail(trigger, (error as Error).message, error);
      throw failure;
    } finally {
      this.#onFailureDuringStart = null;
    }

    const heartbeat =
      this.options.heartbeat === undefined
        ? this.kind === HOST_KIND.SHARED
          ? DEFAULT_HEARTBEAT
          : false
        : this.options.heartbeat;
    if (heartbeat) this.#startHeartbeat(heartbeat);
  }

  /**
   * @summary Runs one message in the worker.
   * @param {In} message The message. Must be structured-cloneable.
   * @returns {Promise<Out>} The result.
   * @throws {HostFailureError} When the host has failed, or fails while the call is pending.
   */
  call(message: In): Promise<Out> {
    if (this.#failure) return Promise.reject(this.#failure);
    if (!this.#endpoint) return Promise.reject(new Error(`The ${this.kind} host is not started.`));
    return this.#endpoint.request<Out>('call', message);
  }

  /**
   * @summary Listens to the processor's one-way messages.
   * @param {(message: unknown) => void} listener Receives each message.
   * @returns {() => void} Removes the listener.
   */
  onPost(listener: (message: unknown) => void): () => void {
    return this.#posts.add(listener);
  }

  /**
   * @summary Listens for a failure after start.
   * @param {(error: HostFailureError) => void} listener Called once, with the failure.
   * @returns {() => void} Removes the listener.
   */
  onFailure(listener: (error: HostFailureError) => void): () => void {
    return this.#failures.add(listener);
  }

  /**
   * @summary Stops the heartbeat, tells the worker to close, and terminates it.
   * @returns {Promise<void>} Resolves once stopped.
   */
  async stop(): Promise<void> {
    this.#stopHeartbeat();
    this.#endpoint?.notify('close');
    this.#endpoint?.close();
    this.#terminate();
  }

  /**
   * @summary Pings the worker every `intervalMs`; an unanswered ping fails the host.
   * @internal
   */
  #startHeartbeat({ intervalMs, timeoutMs }: IHeartbeatOptions): void {
    let beat = 0;
    this.#stopHeartbeat = every(intervalMs, () => {
      this.#endpoint?.request('ping', ++beat, { timeoutMs }).catch((error) => {
        if (error instanceof RpcTimeoutError) {
          this.#fail('heartbeat-missed', `No reply to a ping within ${timeoutMs} ms.`, error);
        }
      });
    });
  }

  /**
   * @summary Fails the host once: terminates it, rejects pending calls, and notifies listeners.
   * @returns {HostFailureError} The failure (the first one, if already failed).
   * @internal
   */
  #fail(trigger: TFailoverTrigger, message: string, cause?: unknown): HostFailureError {
    if (this.#failure) return this.#failure;
    const failure = new HostFailureError(this.kind, trigger, message, { cause });
    this.#failure = failure;
    this.#stopHeartbeat();
    this.#endpoint?.close(failure);
    this.#terminate();
    if (this.#onFailureDuringStart) this.#onFailureDuringStart(failure);
    else this.#failures.emit(failure);
    return failure;
  }

  /**
   * @summary Terminates a dedicated worker, or closes a shared worker's port.
   * @internal
   */
  #terminate(): void {
    const worker = this.#worker;
    this.#worker = null;
    if (!worker) return;
    if ('terminate' in worker) worker.terminate();
    else worker.port.close();
  }
}

/**
 * @summary Runs one processor with hybrid failover.
 *
 * @description
 * Implements {@linkcode IProcessorHandle}. `start` tries the definition's
 * hosts in order, taking a worker-budget slot for physical ones, and keeps
 * the first that starts. When that host fails (a rejected call or a failure
 * event), it releases the slot, records the failover, starts the next host,
 * and re-runs calls that were in flight. `stop` shuts the current host down.
 *
 * The kernel creates one per declared processor, before the unit's `init`,
 * and stops it during teardown.
 *
 * @example
 * Example 1: Start, call, stop
 * ```ts
 * const runner = new ProcessorRunner(def, { budget: new WorkerBudget(2) });
 * await runner.start();
 * await runner.call(input);
 * await runner.stop();
 * ```
 *
 * @example
 * Example 2: Observing where it runs
 * ```ts
 * runner.status.subscribe(() => console.log('now on', runner.status.getSnapshot().host));
 * ```
 *
 * @template In The message type.
 * @template Out The result type.
 * @public
 */
export class ProcessorRunner<In = unknown, Out = unknown> implements IProcessorHandle<In, Out> {
  readonly #store = createStore<IProcessorStatus>({ host: null, failovers: [] });
  readonly #posts = new Set<(message: unknown) => void>();
  readonly #scheduler: IScheduler;
  readonly #budget: WorkerBudget;
  readonly #create: typeof createHost;
  #host: IHost<In, Out> | null = null;
  #index = -1;
  #release: (() => void) | null = null;
  #unsubscribe: (() => void)[] = [];
  #switching: Promise<void> | null = null;

  /**
   * @summary Creates a runner for one processor. No host starts until `start`.
   * @param {IProcessorDef<In, Out>} def The processor definition.
   * @param {IProcessorRunnerOptions} [options] Scheduler, budget, slice budget, handshake timeout and host factory.
   * @throws {ProcessorDefinitionError} When the definition is invalid (see `validateProcessorDef`).
   */
  constructor(
    /**
     * @summary The definition of the processor.
     */
    readonly def: IProcessorDef<In, Out>,
    private readonly options: IProcessorRunnerOptions = {},
  ) {
    validateProcessorDef(def as IProcessorDef<never, unknown>);
    this.#scheduler = options.scheduler ?? createScheduler();
    this.#budget = options.budget ?? defaultBudget();
    this.#create = options.createHost ?? createHost;
  }

  /**
   * @summary The processor's id.
   * @returns {string} The definition's id.
   */
  get id(): string {
    return this.def.id;
  }

  /**
   * @summary The current host and the failovers so far.
   * @returns {IView<IProcessorStatus>} The view.
   */
  get status(): IView<IProcessorStatus> {
    return this.#store.view;
  }

  /**
   * @summary Starts on the first host that works.
   * @returns {Promise<void>} Resolves once a host is running.
   * @throws {ProcessorStartError} When even the virtual host fails to start.
   */
  async start(): Promise<void> {
    await this.#startFrom(0);
  }

  /**
   * @summary Runs one message, re-running it on the next host if the current one fails.
   * @param {In} message The message.
   * @returns {Promise<Out>} The result.
   * @throws {ProcessorNotRunningError} When the runner is not running.
   * @throws {unknown} What the processor throws.
   * @throws {ProcessorStartError} When every remaining host fails during the call.
   */
  async call(message: In): Promise<Out> {
    for (;;) {
      await this.#switching;
      const host = this.#host;
      if (!host) throw new ProcessorNotRunningError(`Processor "${this.id}" is not running.`);
      try {
        return await host.call(message);
      } catch (error) {
        if (!(error instanceof HostFailureError)) throw error;
        // Switch (unless another caller already did), then re-run on the next host.
        if (host === this.#host) await this.#failover(error);
      }
    }
  }

  /**
   * @summary Listens to the processor's one-way messages, whatever the host.
   * @param {(message: unknown) => void} listener Receives each message.
   * @returns {() => void} Removes the listener.
   */
  onPost(listener: (message: unknown) => void): () => void {
    this.#posts.add(listener);
    return () => this.#posts.delete(listener);
  }

  /**
   * @summary Stops the current host and releases its budget slot.
   * @returns {Promise<void>} Resolves once stopped.
   */
  async stop(): Promise<void> {
    await this.#switching;
    const host = this.#host;
    this.#detach();
    await host?.stop();
    this.#store.set({ ...this.#store.view.getSnapshot(), host: null });
  }

  /**
   * @summary Switches to the next host, once, however many callers report the failure.
   * @internal
   */
  #failover(error: HostFailureError): Promise<void> {
    this.#switching ??= (async () => {
      this.#record(error);
      this.#detach();
      await this.#startFrom(this.#index + 1);
    })().finally(() => {
      this.#switching = null;
    });
    return this.#switching;
  }

  /**
   * @summary Starts the first working host from index `first` on.
   * @throws {ProcessorStartError} When none starts.
   * @internal
   */
  async #startFrom(first: number): Promise<void> {
    const hosts = this.def.hosts;
    for (let index = first; index < hosts.length; index++) {
      const kind = hosts[index];
      let release: (() => void) | null = null;
      if (kind !== HOST_KIND.VIRTUAL) {
        release = this.#budget.tryAcquire(kind, `${kind}:${this.id}`);
        if (!release) {
          this.#record(new HostFailureError(kind, 'budget', 'The worker budget is used up.'));
          continue;
        }
      }
      const host = this.#create(kind, this.def, {
        scheduler: this.#scheduler,
        sliceBudgetMs: this.options.sliceBudgetMs ?? 5,
        handshakeTimeoutMs: this.options.handshakeTimeoutMs,
      });
      try {
        await host.start();
      } catch (error) {
        release?.();
        this.#record(
          error instanceof HostFailureError
            ? error
            : new HostFailureError(kind, 'error', (error as Error)?.message ?? String(error), {
                cause: error,
              }),
        );
        continue;
      }
      this.#host = host;
      this.#index = index;
      this.#release = release;
      this.#unsubscribe = [
        // No caller to throw to: if no host can start, the status shows `host: null`.
        host.onFailure((failure) => void this.#failover(failure).catch(() => {})),
        host.onPost((message) => {
          for (const listener of [...this.#posts]) listener(message);
        }),
      ];
      this.#store.set({ ...this.#store.view.getSnapshot(), host: kind });
      return;
    }
    this.#store.set({ ...this.#store.view.getSnapshot(), host: null });
    throw new ProcessorStartError(`Processor "${this.id}" could not start on any host.`);
  }

  /**
   * @summary Unsubscribes from the current host and releases its budget slot.
   * @internal
   */
  #detach(): void {
    for (const unsubscribe of this.#unsubscribe) unsubscribe();
    this.#unsubscribe = [];
    this.#release?.();
    this.#release = null;
    this.#host = null;
  }

  /**
   * @summary Appends a failover to the status.
   * @internal
   */
  #record(error: HostFailureError): void {
    const current = this.#store.view.getSnapshot();
    this.#store.set({
      ...current,
      failovers: [
        ...current.failovers,
        { host: error.host, trigger: error.trigger, message: error.message },
      ],
    });
  }
}

/**
 * @summary Creates the host of `kind` for a processor definition.
 *
 * @description
 * A {@linkcode VirtualHost} from the definition's `load`, or a
 * {@linkcode WorkerHost} from its `dedicated` or `shared` factory, with the
 * definition's handshake timeout and heartbeat. When the definition has no
 * handshake timeout, the host uses `context.handshakeTimeoutMs`, then 5000.
 * It is the default host factory of `ProcessorRunner`.
 *
 * @example
 * Example 1: A dedicated host
 * ```ts
 * const host = createHost('dedicated', def, { scheduler, sliceBudgetMs: 5 });
 * ```
 *
 * @example
 * Example 2: Wrapping it to record which hosts were created
 * ```ts
 * const created: THostKind[] = [];
 * new ProcessorRunner(def, { createHost: (kind, d, c) => (created.push(kind), createHost(kind, d, c)) });
 * ```
 *
 * @template In The message type.
 * @template Out The result type.
 * @param {THostKind} kind The host to create.
 * @param {IProcessorDef<In, Out>} def The processor definition. Must have a factory for physical kinds.
 * @param {object} context The scheduler and the slice budget, for virtual hosts, and the default handshake timeout, for worker hosts.
 * @returns {IHost<In, Out>} The host, not yet started.
 *
 * @public
 */
export function createHost<In, Out>(
  kind: THostKind,
  def: IProcessorDef<In, Out>,
  context: {
    readonly scheduler: IScheduler;
    readonly sliceBudgetMs: number;
    readonly handshakeTimeoutMs?: number;
  },
): IHost<In, Out> {
  if (kind === HOST_KIND.VIRTUAL)
    return new VirtualHost(def.load, context.scheduler, context.sliceBudgetMs, def.config);
  return new WorkerHost(kind, def[kind]!, {
    processorId: def.id,
    handshakeTimeoutMs: def.handshakeTimeoutMs ?? context.handshakeTimeoutMs,
    heartbeat: def.heartbeat?.[kind],
    config: def.config,
  });
}

/**
 * @summary The process-wide worker budget, created on first use.
 * @internal
 */
let sharedBudget: WorkerBudget | null = null;

/**
 * @summary Returns the process-wide worker budget, sized for this device.
 *
 * @description
 * Created on first use with `WorkerBudget.forDevice()`, then shared by every
 * runner that is not given its own budget, so workers stay bounded across
 * the whole platform.
 *
 * @example
 * Example 1: Inspecting usage
 * ```ts
 * defaultBudget().used; // physical workers currently running
 * ```
 *
 * @example
 * Example 2: Runners share it by default
 * ```ts
 * new ProcessorRunner(a); new ProcessorRunner(b); // both count against defaultBudget()
 * ```
 *
 * @returns {WorkerBudget} The shared budget.
 *
 * @public
 */
export function defaultBudget(): WorkerBudget {
  return (sharedBudget ??= WorkerBudget.forDevice());
}
