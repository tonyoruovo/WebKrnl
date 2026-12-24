import type { Packet } from '../../packet/packet';
import type { IPacketEnvelope, IPacketPort } from '../../packet/packet.types';
import type { IProcessorHandle, IProcessorRunnerOptions } from '../../processor/processor.types';
import type { IRouteSource, TScope } from '../../scope/scope.types';
import type {
  IPersistedState,
  IStateCell,
  IView,
  TPolicyShape,
  TReadableKeys,
  TSchedule,
} from '../../state/state.types';
import type { ILifecycleSnapshot, IUnitDefinition } from '../../unit/unit.types';
import type { TIdFactory } from '../shared.types';

import type { Kernel, UnitRuntime } from './kernel';
import type { SUBSYSTEM_KINDS } from './kernel.const';

/**
 * @summary Options for a {@linkcode Kernel}.
 *
 * @description
 * Every option is optional. `router` replaces packet delivery, `persistence`
 * restores and saves unit state, `onError` receives errors that have no caller
 * to throw to, `ids` and `now` replace the id source and the clock (useful in
 * tests), `schedule` replaces view notification scheduling, and `processors`
 * sets the scheduler, worker budget and slice budget shared by every
 * processor.
 *
 * @example
 * Example 1: Production defaults with persistence and error reporting
 * ```ts
 * const kernel = new Kernel(subsystems, {
 *   persistence,
 *   onError: (error, unitId) => errorTracker.capture(error, { unitId }),
 * });
 * ```
 *
 * @example
 * Example 2: A small worker budget on low-end devices
 * ```ts
 * const kernel = new Kernel(subsystems, {
 *   processors: { budget: new WorkerBudget(1), sliceBudgetMs: 4 },
 * });
 * ```
 *
 * @public
 */
export interface IKernelOptions {
  /**
   * @summary Builds the packet router from the kernel.
   * @description The default is {@linkcode directRouter}. An application gives `queue.router` here.
   */
  readonly router?: (kernel: Kernel) => IPacketRouter;
  /**
   * @summary Loads and saves the persisted state of units.
   * @description The kernel loads the state before `init` and saves it at
   * teardown. Without it, no state survives a reload.
   */
  readonly persistence?: IStatePersistence;
  /**
   * @summary Receives the errors that have no caller to go to.
   * @description Examples are a subscriber that throws, a failed `init`, and
   * `ctx.report`. The default writes to `console.error`.
   */
  readonly onError?: (error: unknown, unitId: string) => void;
  /**
   * @summary Makes the ids of packets and spans.
   * @description The default is `crypto.randomUUID`. Tests give a counter to get stable ids.
   */
  readonly ids?: TIdFactory;
  /**
   * @summary The clock, in Unix milliseconds.
   * @description The default is `Date.now`. Every unit reads it with
   * `ctx.now()`, so one fake clock in a test reaches every subsystem.
   */
  readonly now?: () => number;
  /**
   * @summary The source of random numbers in `[0, 1)`, for sampling and for the jitter of retries.
   * @description The default reads `crypto.getRandomValues`. Every unit reads
   * it with `ctx.random()`. Tests give a fixed value to get stable results.
   */
  readonly random?: () => number;
  /**
   * @summary Schedules the notifications of views.
   * @description The default is `queueMicrotask`, so a view notifies one time for each task.
   */
  readonly schedule?: TSchedule;
  /**
   * @summary The scheduler, worker budget and slice budget for all processors (ARCHITECTURE §8).
   */
  readonly processors?: IProcessorRunnerOptions;
  /**
   * @summary The full ids of the units that the kernel must not start (ARCHITECTURE §24.1).
   * @description A listed unit has the status `DISABLED` until
   * `kernel.unit(id).enable()`. An id that no unit has yet applies to a unit
   * that `load` adds later. The kernel does not keep this list after a
   * reload: the application keeps its own record and gives it again.
   * @example
   * Starting without Sync and without the Global outbox of Realtime
   * ```ts
   * new Kernel(subsystems, { disabled: ['sync', 'realtime/global'] });
   * ```
   */
  readonly disabled?: readonly string[];
  /**
   * @summary Tells the kernel when the path changes, so Page scope ends (ARCHITECTURE §11.2.1, §22.1).
   * @description The default is `createBrowserRouteSource()` in a browser, and
   * nothing elsewhere. `null` turns it off. A router adapter gives its own,
   * for example the `vue-router` source of `@webkrnl/vue`.
   */
  readonly routes?: IRouteSource | null;
}

/**
 * @summary A handle on one unit, for applications and the platform.
 *
 * @description
 * Exposes the unit's `id`, its observable `lifecycle`, its `control`
 * interface (only while running), and lifecycle commands: `restart` (from
 * `FAILED`, or a waiting unit), `suspend`, `resume`, `disable`, `enable` and
 * `destroy`. Every command resolves after the kernel has reconciled
 * dependencies.
 *
 * Returned by {@linkcode Kernel.unit}. Framework adapters and the
 * orchestrator build on it.
 *
 * @example
 * Example 1: Suspending work while the page is hidden
 * ```ts
 * document.addEventListener('visibilitychange', () => {
 *   const sync = kernel.unit('sync');
 *   void (document.hidden ? sync.suspend('Page hidden.') : sync.resume());
 * });
 * ```
 *
 * @example
 * Example 2: A retry button for a failed unit
 * ```ts
 * retryButton.onclick = () => kernel.unit('storage/idb').restart();
 * ```
 *
 * @template C The unit's control interface type.
 * @public
 */
export interface IUnitHandle<C extends IControlInterface = IControlInterface> {
  /**
   * @summary The full id of the unit: `subsystem` or `subsystem/feature`.
   */
  readonly id: string;
  /**
   * @summary The lifecycle of the unit, as a view.
   * @description The snapshot holds the `status`, the `reason`, the
   * dependencies that the unit waits for, and the features that are off.
   */
  readonly lifecycle: IView<ILifecycleSnapshot>;
  /**
   * @summary The control interface of the unit, or `undefined` while it does not run.
   * @description Read it again after a restart: the unit then has a new
   * control interface. `isControlInterface(handle.control)` removes `undefined`.
   */
  readonly control: C | undefined;
  /**
   * @summary Starts a `FAILED` unit again, or a unit that waits.
   * @description The promise resolves after the kernel reconciles the
   * dependencies. A unit that still has unmet dependencies stays waiting.
   * @example
   * A retry button for a failed feature
   * ```ts
   * retryButton.onclick = () => kernel.unit('storage/idb').restart();
   * ```
   * @returns {Promise<void>} Resolves after the restart.
   */
  restart(): Promise<void>;
  /**
   * @summary Suspends a running unit, for example when the page is hidden.
   * @description The kernel calls the `suspend` hook of the unit. The Queue
   * holds packets for a suspended target and retries them.
   * @example
   * Suspending while the page is hidden
   * ```ts
   * document.addEventListener('visibilitychange', () => {
   *   if (document.hidden) void kernel.unit('sync').suspend('Page hidden.');
   * });
   * ```
   * @param {string} [reason='Suspended.'] The lifecycle reason.
   * @returns {Promise<void>} Resolves after the unit is `SUSPENDED`.
   */
  suspend(reason?: string): Promise<void>;
  /**
   * @summary Resumes a suspended unit.
   * @description The kernel calls the `resume` hook of the unit. If the hook
   * throws, the unit goes to `FAILED`.
   * @example
   * Resuming when the page is visible again
   * ```ts
   * if (!document.hidden) await kernel.unit('sync').resume();
   * ```
   * @returns {Promise<void>} Resolves after the unit runs again.
   */
  resume(): Promise<void>;
  /**
   * @summary Switches the unit off on purpose (ARCHITECTURE §24.1).
   * @description The kernel tears the unit down, saves its persisted state
   * and moves it to `DISABLED`. A running unit that requires it is suspended
   * until it runs again. A unit that needs it optionally gets `undefined`
   * from `ctx.watch`. The kernel does not persist the switch: the
   * application keeps its own record. A disabled or destroyed unit does not change.
   * @example
   * A setting that turns analytics off
   * ```ts
   * await kernel.unit('analytics').disable('The user opted out.');
   * ```
   * @param {string} [reason='Disabled.'] The lifecycle reason.
   * @returns {Promise<void>} Resolves after the unit is `DISABLED` and the dependents changed.
   * @throws {CentralizedDisableError} For a centralized subsystem: it carries the packets or the platform state.
   */
  disable(reason?: string): Promise<void>;
  /**
   * @summary Switches a disabled unit on again (ARCHITECTURE §24.1).
   * @description The unit goes to `UNINITIALIZED`, and it starts when the
   * kernel runs and its dependencies are met. The call has no effect on a
   * unit that is not `DISABLED`.
   * @example
   * The user opts in again
   * ```ts
   * await kernel.unit('analytics').enable();
   * ```
   * @returns {Promise<void>} Resolves after the start attempt and the reconciliation.
   */
  enable(): Promise<void>;
  /**
   * @summary Destroys the unit. `DESTROYED` is final.
   * @description The kernel runs the disposers of the unit and saves its
   * persisted state. Units that need it are suspended.
   * @example
   * Removing a feature that the user turned off
   * ```ts
   * await kernel.unit('analytics/heatmap').destroy();
   * ```
   * @returns {Promise<void>} Resolves after the unit is `DESTROYED`.
   * @throws {CentralizedDestroyError} For a centralized subsystem: only the platform destroys those.
   */
  destroy(): Promise<void>;
}

/**
 * @summary Moves envelopes between subsystems.
 *
 * @description
 * One method, `route`, which delivers an envelope and, for a request
 * (`expectReply: true`), resolves with the reply. A broadcast has
 * `metadata.target === null`.
 *
 * The kernel sends every packet a port produces through its router. The
 * default is {@linkcode directRouter}; the Queue (M3) replaces it to add
 * admission, priorities, retries and cross-realm delivery.
 *
 * @example
 * Example 1: A router that logs, then delivers directly
 * ```ts
 * const kernel = new Kernel(subsystems, {
 *   router: (k) => {
 *     const direct = directRouter(k);
 *     return {
 *       route(envelope, expectReply) {
 *         console.debug('route', envelope.eventId);
 *         return direct.route(envelope, expectReply);
 *       },
 *     };
 *   },
 * });
 * ```
 *
 * @example
 * Example 2: A router that forwards requests to another realm
 * ```ts
 * const router: IPacketRouter = {
 *   route: (envelope, expectReply) =>
 *     expectReply ? transport.request(envelope) : Promise.resolve(transport.send(envelope)),
 * };
 * ```
 *
 * @public
 */
export interface IPacketRouter {
  /**
   * @summary Routes an envelope.
   * @param {IPacketEnvelope} envelope The envelope; `metadata.target` is `null` for a broadcast.
   * @param {boolean} expectReply `true` for a request: resolve with the reply.
   * @returns {Promise<unknown>} The reply for a request; anything for the rest.
   */
  route(envelope: IPacketEnvelope, expectReply: boolean): Promise<unknown>;
  /**
   * @summary Resolves when the router delivers nothing now (packets that wait for a retry do not count).
   * @description The kernel waits for it at stop, after the featurized
   * subsystems and before the centralized ones, so a packet that is being
   * delivered does not meet a stopped Notification Center.
   * @returns {Promise<void>} Resolves when nothing is being delivered.
   */
  idle?(): Promise<void>;
}

/**
 * @summary Loads and saves units' persisted state (ARCHITECTURE §5).
 *
 * @description
 * `load` returns a unit's {@linkcode IPersistedState} (or `undefined`) and is
 * called once, before the unit's first start. `save` receives the state when
 * the unit is destroyed. Both may be asynchronous. Only keys marked
 * `persisted` are ever saved or restored, and only from a matching schema
 * version.
 *
 * Pass one to the kernel as `persistence`. Until the Storage subsystem is
 * ported (M6), a simple adapter over `localStorage` or IndexedDB will do.
 *
 * @example
 * Example 1: localStorage
 * ```ts
 * const persistence: IStatePersistence = {
 *   load: (id) => JSON.parse(localStorage.getItem(`unit:${id}`) ?? 'null') ?? undefined,
 *   save: (id, state) => localStorage.setItem(`unit:${id}`, JSON.stringify(state)),
 * };
 * ```
 *
 * @example
 * Example 2: In memory, for tests
 * ```ts
 * import { createMemoryPersistence } from '@webkrnl/core/testing';
 * const persistence = createMemoryPersistence({ prefs: { version: 1, data: { theme: 'dark' } } });
 * ```
 *
 * @public
 */
export interface IStatePersistence {
  /**
   * @summary Returns a unit's persisted state.
   * @param {string} unitId The unit's full id.
   * @returns The persisted state, or `undefined` when there is none.
   */
  load(
    unitId: string,
  ): IPersistedState<object> | undefined | Promise<IPersistedState<object> | undefined>;
  /**
   * @summary Saves the persisted state of a unit.
   * @description The kernel calls it when it tears the unit down.
   * @example
   * Saving to Web Storage
   * ```ts
   * save: (unitId, state) => localStorage.setItem(`state:${unitId}`, JSON.stringify(state)),
   * ```
   * @param {string} unitId The full id of the unit.
   * @param {IPersistedState<object>} state The persisted keys and their schema version.
   * @returns {void | Promise<void>} Resolves when the state is saved.
   */
  save(unitId: string, state: IPersistedState<object>): void | Promise<void>;
}

/**
 * @summary What a {@linkcode UnitRuntime} needs from the kernel.
 *
 * @description
 * Dependency checks (`unmet`), lookups (`runtime`), change notification
 * (`changed`, which can ask for dependency reconciliation), error reporting
 * (`reportError`), packet ports (`port`), and the shared options for
 * persistence, processors and view scheduling.
 *
 * @example
 * Example 1: The kernel implements it
 * ```ts
 * const host: IRuntimeHost = { unmet, runtime, changed, reportError, port, persistence };
 * ```
 *
 * @example
 * Example 2: A minimal host for a runtime test
 * ```ts
 * const host: IRuntimeHost = {
 *   unmet: () => [], runtime: () => undefined, changed: () => {},
 *   reportError: console.error, port: () => fakePort,
 * };
 * ```
 *
 * @internal
 */
export interface IRuntimeHost {
  /** Required dependencies (and the parent, for features) that are not met. */
  unmet(runtime: UnitRuntime): string[];
  /** Looks up any unit by full id. */
  runtime(id: string): UnitRuntime | undefined;
  /** Called after every change; `reconcile` asks the kernel to re-check dependencies. */
  changed(runtime: UnitRuntime, reconcile: boolean): void;
  /** Reports an error that has no caller to throw to. */
  reportError(error: unknown, unitId: string): void;
  /** The clock of the kernel, in Unix milliseconds. */
  readonly now: () => number;
  /** The id source of the kernel. */
  readonly ids: TIdFactory;
  /** The source of random numbers of the kernel, in `[0, 1)`. */
  readonly random: () => number;
  /** The packet port for this runtime. */
  port(runtime: UnitRuntime): IPacketPort;
  /** Loads and saves persisted state. */
  readonly persistence?: IStatePersistence;
  /** Scheduler, worker budget and slice budget shared by every processor. */
  readonly processors?: IProcessorRunnerOptions;
  /** View notification scheduling. */
  readonly schedule?: TSchedule;
  /** Every unit's lifecycle snapshot, for `ctx.statuses`. */
  readonly statuses: IView<Readonly<Record<string, ILifecycleSnapshot>>>;
}

/**
 * @summary A unit's public surface: commands it performs on itself, and read-only views (ARCHITECTURE §6).
 *
 * @description
 * `commands` are functions the unit runs on its own behalf; "setters" are
 * commands too, so the unit validates and applies every change itself.
 * `views` are {@linkcode IView}s of state the unit chooses to expose. Callers
 * never get a mutable reference to the unit's state.
 *
 * A unit builds it in `control(ctx)`, usually with
 * {@linkcode createControlInterface}, which adds the defaults. Other units
 * reach it through `ctx.dependency(id)` and `ctx.sibling(id)`; applications
 * reach it through `kernel.controls` and `kernel.unit(id).control`.
 *
 * @example
 * Example 1: A settings control interface
 * ```ts
 * control: (ctx) =>
 *   createControlInterface(ctx, {
 *     commands: {
 *       setTheme: (theme: 'light' | 'dark') => ctx.state.update((s) => void (s.theme = theme)),
 *     },
 *   }), // views.state is ctx.state.readable
 * ```
 *
 * @example
 * Example 2: Using another unit's control interface
 * ```ts
 * const storage = ctx.dependency<StorageControl>('storage');
 * await storage?.commands.put('theme', 'dark');
 * ```
 *
 * @public
 * @see {@linkcode createControlInterface}
 * @see {@linkcode isControlInterface}
 * @see {@linkcode NO_CONTROL}
 */
export interface IControlInterface {
  /**
   * @summary The commands that the unit does on itself, by name.
   * @description A command validates its arguments and changes the state of
   * its own unit (amendment A9). Other units never get a mutable reference to that state.
   */
  readonly commands: TControlCommands;
  /**
   * @summary The read-only views of the unit's state, by name.
   * @description Most units give `state`, which is `ctx.state.readable`. Framework bindings use these views.
   */
  readonly views: TControlViews;
}

/**
 * @summary What the kernel gives a unit while it runs.
 *
 * @description
 * Holds the unit's full `id`, its own {@linkcode IStateCell} (`state`), an
 * `AbortSignal` aborted on teardown (`signal`), and its packet `port`. Its
 * methods reach other units (`dependency`, `sibling`) and processors
 * (`processor`), and report the unit's condition (`busy`, `fail`).
 *
 * The kernel passes it to `init`, `suspend`, `resume`, `control` and
 * `receive`. It is the only way a unit touches the platform, which keeps
 * units testable with `@webkrnl/core/testing`.
 *
 * @example
 * Example 1: Cancelling work on teardown
 * ```ts
 * init: (ctx) => {
 *   void fetch('/config', { signal: ctx.signal }).then(applyConfig);
 * },
 * ```
 *
 * @example
 * Example 2: Reporting a runtime failure
 * ```ts
 * init: (ctx) => {
 *   socket.addEventListener('error', (event) => ctx.fail(new Error('socket failed')));
 * },
 * ```
 *
 * @example
 * Example 3: Signalling heavy work
 * ```ts
 * ctx.busy(true);
 * try { await reindex(); } finally { ctx.busy(false); }
 * ```
 *
 * @template S The unit's state shape.
 * @template TReadable The readable keys of the state.
 * @public
 */
export interface IUnitContext<S, TReadable extends keyof S = never> {
  /**
   * @summary The full id of the unit: `subsystem` or `subsystem/feature`.
   */
  readonly id: string;
  /**
   * @summary The state of the unit.
   * @description Only this unit can change it, with `ctx.state.update`. Give
   * `ctx.state.readable` to other units through a view.
   */
  readonly state: IStateCell<S, TReadable>;
  /**
   * @summary A signal that aborts when the kernel tears the unit down.
   * @description Teardown occurs when the unit is destroyed or fails, or when
   * its parent stops. Pass the signal to `fetch` and timers to stop their work.
   */
  readonly signal: AbortSignal;
  /**
   * @summary The packet port of the unit.
   * @description A feature uses the port of its parent subsystem.
   */
  readonly port: IPacketPort;
  /**
   * @summary Returns the control interface of a declared dependency.
   * @description The value is `undefined` while the dependency does not run.
   * Read it again each time: the dependency gets a new control interface when it restarts.
   * @example
   * Writing through Storage when it runs
   * ```ts
   * await ctx.dependency<StorageControl>('storage')?.commands.put('theme', 'dark');
   * ```
   * @template C The dependency's control interface type.
   * @param {string} target A target listed in this unit's `requires`.
   * @returns {C | undefined} The control interface, or `undefined` while the dependency is not running.
   * @throws {UnitContextError} When `target` is not one of this unit's declared dependencies.
   */
  dependency<C extends IControlInterface = IControlInterface>(target: string): C | undefined;
  /**
   * @summary Follows a declared dependency as it starts and stops (late binding, ARCHITECTURE §7.2).
   * @description
   * Calls `listener` at once with the dependency's control interface (or
   * `undefined` while it is not running), then again whenever that changes:
   * it starts, stops, or restarts with a new control interface. Stops by
   * itself when the unit is torn down. An error thrown by `listener` is
   * reported, not propagated.
   * @example
   * Binding a sink when Storage starts
   * ```ts
   * ctx.watch<StorageControl>('storage', (storage) => {
   *   if (storage) void sink.bind((entry) => storage.commands.append('logs', entry));
   *   else sink.unbind();
   * });
   * ```
   * @template C The dependency's control interface type.
   * @param {string} target A target listed in this unit's `requires`.
   * @param {(control: C | undefined) => void} listener Called with each new control interface, or `undefined`.
   * @returns {() => void} Stops following earlier.
   * @throws {UnitContextError} When `target` is not one of this unit's declared dependencies.
   */
  watch<C extends IControlInterface = IControlInterface>(
    target: string,
    listener: (control: C | undefined) => void,
  ): () => void;
  /**
   * @summary Reports an error the unit recovered from.
   * @description The error goes to the `onError` option of the kernel, with
   * the id of this unit. The lifecycle of the unit does not change. Use `fail`
   * for an error that the unit cannot recover from.
   * @example
   * Reporting a failed write that the unit retries later
   * ```ts
   * sink.write(entry).catch((error) => ctx.report(error));
   * ```
   * @param {unknown} error What went wrong.
   */
  report(error: unknown): void;
  /**
   * @summary Reads the clock of the kernel, in Unix milliseconds.
   * @description The kernel option `now` sets the clock. The default is
   * `Date.now`. Use it for timestamps and time-outs, so that a test can give
   * one fake clock to the kernel and reach every unit.
   * @example
   * Stamping a record
   * ```ts
   * ctx.state.update((s) => ({ ...s, savedAt: ctx.now() }));
   * ```
   * @returns {number} The current time, in Unix milliseconds.
   */
  now(): number;
  /**
   * @summary Makes a new id with the id source of the kernel.
   * @description The kernel option `ids` sets the source. The default is
   * `crypto.randomUUID`.
   * @example
   * Naming a queued item
   * ```ts
   * const item = { id: ctx.ids(), payload };
   * ```
   * @returns {string} A new id.
   */
  ids(): string;
  /**
   * @summary Reads a random number in `[0, 1)` from the kernel.
   * @description The kernel option `random` sets the source. The default
   * reads `crypto.getRandomValues`. Use it for sampling and for the jitter of retries.
   * @example
   * Sampling one session in ten
   * ```ts
   * const sampled = ctx.random() < 0.1;
   * ```
   * @returns {number} A number from 0 (included) to 1 (not included).
   */
  random(): number;
  /**
   * @summary Returns the control interface of a sibling feature (ARCHITECTURE §3.1).
   * @description Only a feature has siblings: the other features of its parent.
   * @example
   * The `sync` feature reads the queue of its `outbox` sibling
   * ```ts
   * const outbox = ctx.sibling<OutboxControl>('outbox');
   * ```
   * @template C The sibling's control interface type.
   * @param {string} featureId The sibling's id inside the parent.
   * @returns {C | undefined} The control interface, or `undefined` while the sibling is not running.
   * @throws {UnitContextError} When called from a subsystem, or for an unknown sibling.
   */
  sibling<C extends IControlInterface = IControlInterface>(featureId: string): C | undefined;
  /**
   * @summary Marks the unit busy or idle (`READY` <-> `BUSY`).
   * @description Global State counts busy units to find the platform status.
   * The call has no effect in other statuses.
   * @example
   * Marking heavy work
   * ```ts
   * ctx.busy(true);
   * try { await reindex(); } finally { ctx.busy(false); }
   * ```
   * @param {boolean} isBusy `true` during heavy work, `false` after it.
   */
  busy(isBusy: boolean): void;
  /**
   * @summary Reports a failure at runtime.
   * @description The kernel tears the unit down and moves it to `FAILED`. A
   * failed feature makes its parent `DEGRADED` (ARCHITECTURE §3.1). The call
   * has no effect when the unit does not run. During `init`, throw instead.
   * @example
   * Failing when a socket breaks
   * ```ts
   * socket.addEventListener('error', () => ctx.fail(new Error('Socket failed.')));
   * ```
   * @param {unknown} error What went wrong. Its message becomes the lifecycle reason.
   */
  fail(error: unknown): void;
  /**
   * @summary Returns one of the processors of this unit (ARCHITECTURE §8).
   * @example
   * Running a job on the best available host
   * ```ts
   * const total = await ctx.processor<{ items: number[] }, number>('sum').run({ items });
   * ```
   * @template In The processor's message type.
   * @template Out The processor's result type.
   * @param {string} id The processor's id.
   * @returns {IProcessorHandle<In, Out>} The processor handle.
   * @throws {UnitContextError} For an id the unit does not declare.
   */
  processor<In = unknown, Out = unknown>(id: string): IProcessorHandle<In, Out>;
  /**
   * @summary Every unit's lifecycle snapshot, keyed by full id. Read-only.
   * @description The same view as `kernel.statuses`. Global State derives the
   * platform status from it; other units can use it to adapt to the rest of
   * the platform.
   */
  readonly statuses: IView<Readonly<Record<string, ILifecycleSnapshot>>>;
}

/**
 * @summary A subsystem: a unit with an identity, a scope and a packet port.
 *
 * @description
 * Adds to {@linkcode IUnitDefinition} the subsystem's `scope` (how far its
 * broadcasts reach), its `kind` (`centralized` subsystems are destroyed only
 * by the platform), the event ids it `subscribes` to, and `receive`, which
 * handles packets addressed or broadcast to it and returns the reply.
 *
 * Every package that provides a subsystem exports one, usually written with
 * {@linkcode defineSubsystem}. The kernel takes a list of them.
 *
 * @example
 * Example 1: A subsystem that answers requests
 * ```ts
 * const echo: ISubsystemDefinition = {
 *   id: 'echo',
 *   scope: 'tab',
 *   kind: 'featurized',
 *   state: { initial: {} },
 *   receive: (packet) => packet.take(),
 *   control: () => NO_CONTROL,
 * };
 * ```
 *
 * @example
 * Example 2: A subsystem that listens to broadcasts
 * ```ts
 * const audit: ISubsystemDefinition = {
 *   id: 'audit',
 *   scope: 'tab',
 *   kind: 'featurized',
 *   subscribes: ['auth:login', 'auth:logout'],
 *   state: { initial: {} },
 *   receive: (packet) => record(packet.header.eventId, packet.take()),
 *   control: () => NO_CONTROL,
 * };
 * ```
 *
 * @template S The state shape.
 * @template C The control interface type.
 * @template TReadable The readable keys of the state. `defineSubsystem` infers them.
 * @template TId The id. A literal id lets the kernel type the control of the subsystem (ARCHITECTURE §24.3).
 * @public
 */
export interface ISubsystemDefinition<
  S extends object = object,
  C extends IControlInterface = IControlInterface,
  TReadable extends keyof S = never,
  TId extends string = string,
> extends IUnitDefinition<S, C, TReadable, TId> {
  /**
   * @summary The scope of the subsystem: how far its broadcasts go (ARCHITECTURE §11).
   * @description A broadcast always has the scope of its sender. Requests can go to any scope.
   */
  readonly scope: TScope;
  /**
   * @summary The kind of the subsystem.
   * @description The kernel boots `centralized` subsystems first, and only the
   * platform destroys them (ARCHITECTURE §2). All other subsystems are `featurized`.
   */
  readonly kind: TSubsystemKind;
  /**
   * @summary `true` for a group: its features are members (ARCHITECTURE §26.3).
   * @description A member is a subsystem definition. It keeps its own scope,
   * kind and `receive`, and the kernel addresses it by its full id
   * (`state/settings`). A group is centralized when one of its members is.
   * Build a group with {@linkcode defineGroup}. The default is `false`.
   */
  readonly group?: boolean;
  /**
   * @summary The event ids of the broadcasts that this subsystem receives.
   * @description The subsystem must also have a `receive` handler.
   */
  readonly subscribes?: readonly string[];
  /**
   * @summary Handles a packet that is addressed or broadcast to this subsystem.
   * @description For a request, the return value is the reply. For a
   * broadcast, the kernel ignores the return value. A throw goes back to the
   * requester, or into the trail of the broadcast.
   * @example
   * Answering a request
   * ```ts
   * receive: (packet) => {
   *   const { key } = packet.take() as { key: string };
   *   return read(key);
   * },
   * ```
   * @param {Packet} packet The packet. Its payload can be taken once.
   * @param {IUnitContext<S, TReadable>} ctx The subsystem's context.
   * @returns {unknown} The reply, for a request. Ignored for broadcasts.
   */
  receive?(packet: Packet, ctx: IUnitContext<S, TReadable>): unknown;
}

/**
 * @summary The kind of a subsystem: `centralized` or `featurized`.
 * @description The kernel boots `centralized` subsystems first, and only the
 * platform destroys them (ARCHITECTURE §2). All other subsystems are `featurized`.
 * @example
 * A kind
 * ```ts
 * const kind: TSubsystemKind = SUBSYSTEM_KIND.FEATURIZED;
 * ```
 * @public
 */
export type TSubsystemKind = (typeof SUBSYSTEM_KINDS)[number];

/**
 * @summary The commands of a control interface, by name.
 * @example
 * Commands
 * ```ts
 * const commands: TControlCommands = { increment: () => count++ };
 * ```
 * @public
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type TControlCommands = Readonly<Record<string, (...args: any[]) => unknown>>;

/**
 * @summary The views of a control interface, by name.
 * @example
 * Views
 * ```ts
 * const views: TControlViews = { state: ctx.state.readable };
 * ```
 * @public
 */
export type TControlViews = Readonly<Record<string, IView<unknown>>>;

/**
 * @summary The parts that {@linkcode createControlInterface} takes. Both are optional.
 *
 * @example
 * Example 1: Commands only
 * ```ts
 * const parts: IControlParts<{ ping: () => string }, {}> = { commands: { ping: () => 'pong' } };
 * ```
 *
 * @example
 * Example 2: An extra view
 * ```ts
 * const parts: IControlParts<{}, { history: IView<string[]> }> = { views: { history: ring.view } };
 * ```
 *
 * @template TCommands The commands.
 * @template TViews The views.
 * @public
 */
export interface IControlParts<
  TCommands extends TControlCommands = TControlCommands,
  TViews extends TControlViews = TControlViews,
> {
  /**
   * @summary The commands. The default is `{}`.
   */
  readonly commands?: TCommands;
  /**
   * @summary The views. The default is `{}`.
   * @description Without a `state` view, the constructor adds
   * `ctx.state.readable` when the policy has a readable key.
   */
  readonly views?: TViews;
}

/**
 * @summary The control interface that {@linkcode createControlInterface} builds.
 *
 * @description
 * The commands and the views keep their precise types. When the state has
 * readable keys and the author gives no `state` view, `views.state` is
 * `IView<Pick<S, TReadable>>` (ARCHITECTURE §24.4).
 *
 * @example
 * The type of a counter control
 * ```ts
 * type TCounterControl = TControlInterfaceOf<{ count: number }, 'count', { increment: () => void }, {}>;
 * // { commands: { increment: () => void }; views: { state: IView<{ count: number }> } }
 * ```
 *
 * @template S The state shape.
 * @template TReadable The readable keys.
 * @template TCommands The commands.
 * @template TViews The views that the author gives.
 * @public
 */
export type TControlInterfaceOf<
  S,
  TReadable extends keyof S,
  TCommands extends TControlCommands,
  TViews extends TControlViews,
> = {
  /** @summary The commands, with their precise types. */
  readonly commands: TCommands;
  /** @summary The views: the state view when the constructor adds it, and the views of the author. */
  readonly views: ([TReadable] extends [never]
    ? Record<never, never>
    : 'state' extends keyof TViews
      ? Record<never, never>
      : { readonly state: IView<Pick<S, TReadable>> }) &
    TViews;
};

/**
 * @summary What `defineSubsystem` takes: a subsystem definition whose id, policy and features keep their literal types.
 *
 * @description
 * The same fields as {@linkcode ISubsystemDefinition}. `id`, `state.policy`
 * and `features` are type parameters, so `defineSubsystem` can infer the
 * literal id, the readable keys and the ids of the features (ARCHITECTURE §24.3).
 *
 * @example
 * A draft
 * ```ts
 * const draft: TSubsystemDraft<{}, IControlInterface, 'echo', {}, readonly []> = {
 *   id: 'echo', scope: 'tab', kind: 'featurized', state: { initial: {} }, control: () => NO_CONTROL,
 * };
 * ```
 *
 * @template S The state shape.
 * @template C The control interface.
 * @template TId The literal id.
 * @template TPolicy The policy.
 * @template TFeatures The features.
 * @public
 */
export type TSubsystemDraft<
  S extends object,
  C extends IControlInterface,
  TId extends string,
  TPolicy extends TPolicyShape<S>,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  TFeatures extends readonly IUnitDefinition<any, any>[],
> = Omit<
  ISubsystemDefinition<S, C, TReadableKeys<TPolicy> & keyof S>,
  'id' | 'state' | 'features'
> & {
  /** @summary The id, with its literal type. */
  readonly id: TId;
  /** @summary The features, with their literal types. */
  readonly features?: TFeatures;
  /** @summary The state: its initial value, its policy and its schema version (ARCHITECTURE §5). */
  readonly state: {
    /** @summary The initial value of the state. It must be structured-cloneable. */
    readonly initial: S;
    /** @summary The exposure of each key. The readable keys come from it. */
    readonly policy?: TPolicy;
    /** @summary The schema version of the persisted keys. The default is `1`. */
    readonly version?: number;
  };
};

/**
 * @summary What `defineSubsystem` returns: the definition, with its literal id and its features.
 *
 * @description
 * The kernel reads the literal `id` and `features` of each definition to type
 * `kernel.controls` and `kernel.unit` for the units that it knows at
 * construction (ARCHITECTURE §24.3).
 *
 * @example
 * The type of a subsystem
 * ```ts
 * const echo = defineSubsystem({ id: 'echo', scope: 'tab', kind: 'featurized', state: { initial: {} }, control: () => NO_CONTROL });
 * type TEcho = typeof echo; // TDefinedSubsystem<{}, ..., 'echo', {}, readonly []>
 * ```
 *
 * @template S The state shape.
 * @template C The control interface.
 * @template TId The literal id.
 * @template TPolicy The policy.
 * @template TFeatures The features.
 * @public
 */
export type TDefinedSubsystem<
  S extends object,
  C extends IControlInterface,
  TId extends string,
  TPolicy extends TPolicyShape<S>,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  TFeatures extends readonly IUnitDefinition<any, any>[],
> = ISubsystemDefinition<S, C, TReadableKeys<TPolicy> & keyof S> & {
  /** @summary The id, with its literal type. */
  readonly id: TId;
  /** @summary The features, with their literal types. */
  readonly features?: TFeatures;
};

/**
 * @summary The control interface of a unit definition: the return type of its `control`.
 * @example
 * The control of a definition
 * ```ts
 * type TCounterControl = TControlOf<typeof counter>;
 * ```
 * @template TDefinition The definition.
 * @public
 */
export type TControlOf<TDefinition> = TDefinition extends {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  control(ctx: any): infer C;
}
  ? C extends IControlInterface
    ? C
    : IControlInterface
  : IControlInterface;

/**
 * @summary Turns a union into an intersection.
 * @internal
 */
type TUnionToIntersection<U> = (U extends unknown ? (value: U) => void : never) extends (
  value: infer I,
) => void
  ? I
  : never;

/**
 * @summary The controls of the features of one unit, keyed by `<parent>/<feature>`, nested features included.
 * @internal
 */
type TFeatureControls<TParentId extends string, TFeatures> = TFeatures extends readonly (infer F)[]
  ? TUnionToIntersection<
      F extends { readonly id: infer TId extends string }
        ? string extends TId
          ? Record<never, never>
          : { readonly [K in `${TParentId}/${TId}`]: TControlOf<F> } & TFeatureControls<
              `${TParentId}/${TId}`,
              F extends { readonly features?: infer TNested } ? TNested : never
            >
        : Record<never, never>
    >
  : Record<never, never>;

/**
 * @summary The controls of the units that a list of definitions declares, by full id.
 *
 * @description
 * Each definition with a literal `id` gives one key, and each of its features
 * gives a key `<id>/<feature>`. A definition whose `id` is only `string`
 * gives no key. `defineSubsystem` and `defineUnit` keep the literal ids.
 *
 * @example
 * The known units of a kernel
 * ```ts
 * type TKnown = TControlsOf<[typeof counter, typeof storage]>;
 * // { counter: TCounterControl; storage: IStorageControl; 'storage/idb': ... }
 * ```
 *
 * @template TDefinitions The definitions.
 * @public
 */
export type TControlsOf<TDefinitions extends readonly unknown[]> = TUnionToIntersection<
  {
    [I in keyof TDefinitions]: TDefinitions[I] extends { readonly id: infer TId extends string }
      ? string extends TId
        ? Record<never, never>
        : { readonly [K in TId]: TControlOf<TDefinitions[I]> } & TFeatureControls<
            TId,
            TDefinitions[I] extends { readonly features?: infer F } ? F : never
          >
      : Record<never, never>;
  }[number]
>;

/**
 * @summary The controls of every unit of a kernel, by full id (ARCHITECTURE §24.3).
 *
 * @description
 * - A **known** unit (in `TKnown`) is value nullable: the property always
 *   exists, and its value is `undefined` while the unit does not run.
 * - A unit that may load later (in `TOptional`) is property nullable: the
 *   property exists only while the unit is loaded.
 *
 * `isControlInterface` removes `undefined` from either kind.
 *
 * @example
 * Example 1: A known unit
 * ```ts
 * const counter = kernel.controls.counter; // TCounterControl | undefined
 * if (isControlInterface(counter)) counter.commands.increment();
 * ```
 *
 * @example
 * Example 2: A unit that the application loads later
 * ```ts
 * const kernel = new Kernel<typeof subsystems, { cart: ICartControl }>(subsystems);
 * kernel.controls.cart?.commands.add(item); // cart?: ICartControl
 * ```
 *
 * @template TKnown The controls of the units that the kernel knows at construction.
 * @template TOptional The controls of the units that the application can load later.
 * @public
 */
export type TKernelControls<TKnown, TOptional = Record<never, never>> = {
  readonly [K in keyof TKnown]: TKnown[K] | undefined;
} & {
  readonly [K in Exclude<keyof TOptional, keyof TKnown>]?: TOptional[K];
};

/**
 * @summary A subsystem definition with added features: what `withFeatures` returns.
 * @description The type keeps the literal ids of the built-in features and of
 * the added ones, so `kernel.controls` knows them (ARCHITECTURE §24.3, §24.5).
 * @example
 * Global State with a probe
 * ```ts
 * type TGlobalState = TWithFeatures<typeof globalState, readonly [typeof probe]>;
 * ```
 * @template TDefinition The subsystem definition.
 * @template TFeatures The added features.
 * @public
 */
export type TWithFeatures<
  TDefinition extends ISubsystemDefinition,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  TFeatures extends readonly IUnitDefinition<any, any>[],
> = TDefinition & {
  /** @summary The built-in features, then the added ones. */
  readonly features?: readonly [...NonNullable<TDefinition['features']>, ...TFeatures];
};

/**
 * @summary The input of {@linkcode defineGroup}: the id of the group and its members.
 * @example
 * Example 1: The State group
 * ```ts
 * const draft: IGroupDraft<'state', readonly [typeof device, typeof settings]> = {
 *   id: 'state',
 *   members: [device, settings],
 * };
 * ```
 * @example
 * Example 2: A group with another scope
 * ```ts
 * defineGroup({ id: 'shop', scope: 'window', members: [cart, orders] });
 * ```
 * @template TId The literal id of the group.
 * @template TMembers The member definitions.
 * @public
 */
export interface IGroupDraft<TId extends string, TMembers extends readonly ISubsystemDefinition[]> {
  /**
   * @summary The id of the group, for example `state`.
   */
  readonly id: TId;
  /**
   * @summary The members: subsystem definitions, each with its own scope, kind and `receive`.
   */
  readonly members: TMembers;
  /**
   * @summary The scope of the group itself. The default is `tab`.
   * @description The group sends no packets, so its scope matters only for its
   * lifecycle. Each member keeps its own scope.
   */
  readonly scope?: TScope;
}

/**
 * @summary A group definition: what {@linkcode defineGroup} returns (ARCHITECTURE §26.3).
 * @description A subsystem with `group: true`, no state and no control, and
 * the members as its features. The type keeps the tuple of the members, so
 * `kernel.controls` keys each member by its full id (`'state/device'`).
 * @example
 * Example 1: The type of a group
 * ```ts
 * type TState = TDefinedGroup<'state', readonly [typeof device, typeof settings]>;
 * ```
 * @example
 * Example 2: The controls of its members
 * ```ts
 * type TKnown = TControlsOf<[TState]>; // { state: ...; 'state/device': ...; 'state/settings': ... }
 * ```
 * @template TId The literal id of the group.
 * @template TMembers The member definitions.
 * @public
 */
export type TDefinedGroup<
  TId extends string,
  TMembers extends readonly ISubsystemDefinition[],
> = ISubsystemDefinition<Record<never, never>, IControlInterface, never, TId> & {
  /** @summary Always `true`: the features are members. */
  readonly group: true;
  /** @summary The members. */
  readonly features: TMembers;
};
