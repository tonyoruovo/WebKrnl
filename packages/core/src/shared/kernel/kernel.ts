/**
 * @fileoverview
 * @summary The kernel: registers subsystems, enforces dependencies and runs every unit.
 * @description
 * Implements docs/ARCHITECTURE.md §3.3 and §7.1:
 *
 * - Validates the dependency graph of every subsystem and feature at construction,
 *   and again at each `load` (ARCHITECTURE §24.2).
 * - Starts subsystems in dependency order. A unit whose required dependency is
 *   not met waits (`UNINITIALIZED` + `waitingFor`) and starts when it is.
 * - A running unit whose required dependency stops is suspended, and resumed
 *   when the dependency runs again.
 * - Builds each unit's packet port and delivers packets through a pluggable
 *   {@linkcode IPacketRouter}. Until the Queue exists (M3), the default
 *   {@linkcode directRouter} delivers in the same realm.
 *
 * ```text
 *   new Kernel(subsystems)   build runtimes, validate the graph (throws on cycles)
 *   kernel.start()           start in boot order, then reconcile until stable
 *   (any status change)      reconcile: start waiting units, suspend or resume dependents
 *   kernel.load(definition)  register and check a subsystem; start it when the kernel runs
 *   kernel.unload(id)        destroy a subsystem and remove it
 *   handle.disable/enable()  switch a unit off on purpose, and on again (DISABLED)
 *   kernel.stop()            destroy in reverse boot order, centralized subsystems included
 *   ```
 *
 * @example
 * Booting, using and stopping the platform
 * ```ts
 * import { Kernel } from '@webkrnl/core';
 *
 * const kernel = new Kernel([storage, auth]);
 * await kernel.start();
 * await kernel.unit<AuthControl>('auth').control?.commands.login(credentials);
 * await kernel.stop();
 * ```
 *
 * @example
 * Showing the platform's state in a status bar
 * ```ts
 * kernel.statuses.subscribe(() => {
 *   const statuses = kernel.statuses.getSnapshot();
 *   const failed = Object.entries(statuses).filter(([, s]) => s.status === 'FAILED');
 *   statusBar.textContent = failed.length ? `${failed.length} part(s) unavailable` : 'All systems running';
 * });
 * ```
 *
 * @throws {DependencyCycleError} From the {@linkcode Kernel} constructor when required dependencies form a cycle.
 * @see [Package README](../README.md)
 * @author MathAid
 */

import {
  appendFingerprint,
  createEnvelope,
  makeFingerprint,
  Packet,
  PacketExpiredError,
} from '../../packet';
import type {
  IFingerprintTrail,
  IOutgoingPacket,
  IPacketEnvelope,
  IPacketPort,
} from '../../packet/packet.types';
import { ProcessorRunner, validateProcessorDef } from '../../processor';
import { ProcessorDefinitionError } from '../../processor/processor.error';
import { assertSendAllowed, createBrowserRouteSource } from '../../scope';
import { SCOPE } from '../../scope/scope.const';
import type { IRouteSource, TScope } from '../../scope/scope.types';
import { createStateCell, createStore } from '../../state';
import type { IStateCell, IView } from '../../state/state.types';
import {
  DependencyGraph,
  isRequired,
  Lifecycle,
  isRunningStatus,
  UnitUnavailableError,
} from '../../unit';
import { UNIT_STATUS } from '../../unit/unit.const';
import { UnitDefinitionError } from '../../unit/unit.error';
import type {
  IDependency,
  IDependencyNode,
  ILifecycleSnapshot,
  IUnitDefinition,
  TDisposer,
  TUnitStatus,
} from '../../unit/unit.types';
import { DOM_EVENT } from '../shared.const';
import { after, hasBrowserHistory } from '../shared.io';
import type { TIdFactory } from '../shared.types';
import { secureRandom } from '../shared.utils';

import { SUBSYSTEM_KIND } from './kernel.const';
import {
  CentralizedDestroyError,
  CentralizedDisableError,
  DuplicateUnitError,
  KernelStoppedError,
  UnitContextError,
  UnknownUnitError,
} from './kernel.error';
import type {
  IControlInterface,
  IKernelOptions,
  IPacketRouter,
  IRuntimeHost,
  ISubsystemDefinition,
  TControlOf,
  TControlsOf,
  TKernelControls,
  TSubsystemKind,
  IUnitContext,
  IUnitHandle,
} from './kernel.types';

/** The lifecycle reason of a unit that is switched off without a reason. */
const DISABLED_REASON = 'Disabled.';

/**
 * @summary The platform kernel.
 *
 * @description
 * Takes the platform's {@linkcode ISubsystemDefinition}s and runs them. The
 * constructor builds a runtime for every subsystem and feature and validates
 * the dependency graph. `start` boots in dependency order; `stop` destroys in
 * reverse. While running, the kernel reconciles dependencies after every
 * status change, delivers packets (`deliver`, `broadcast`), and publishes every
 * unit's lifecycle in `statuses`. `unit(id)` returns a {@linkcode IUnitHandle}.
 *
 * An application creates exactly one kernel, usually through the platform
 * orchestrator (M10) or a framework adapter. Tests use
 * `createTestPlatform` from `@webkrnl/core/testing`, which wraps one.
 *
 * @example
 * Example 1: Boot and stop
 * ```ts
 * const kernel = new Kernel([storage, auth, sync]);
 * await kernel.start();
 * // ...
 * await kernel.stop();
 * ```
 *
 * @example
 * Example 2: Waiting for a unit that depends on a slow dependency
 * ```ts
 * await kernel.start();
 * kernel.unit('sync').lifecycle.getSnapshot(); // { status: 'UNINITIALIZED', waitingFor: ['network'] }
 * ```
 *
 * @example
 * Example 3: Stopping on page unload
 * ```ts
 * addEventListener('pagehide', (event) => {
 *   if (!event.persisted) void kernel.stop();
 * });
 * ```
 *
 * @example
 * Example 4: The typed controls of the known units
 * ```ts
 * const kernel = new Kernel([counter, storage]);
 * const counterControl = kernel.controls.counter; // TCounterControl | undefined
 * if (isControlInterface(counterControl)) counterControl.commands.increment();
 * ```
 *
 * @template TSubsystems The definitions that the constructor gets. Their literal ids type `controls` and `unit`.
 * @template TOptional The controls of the units that the application can load later, by id (ARCHITECTURE §24.3).
 * @public
 */
export class Kernel<
  const TSubsystems extends readonly ISubsystemDefinition[] = readonly ISubsystemDefinition[],
  TOptional extends object = Record<never, never>,
> {
  readonly #runtimes = new Map<string, UnitRuntime>();
  readonly #roots: UnitRuntime[] = [];
  #order: UnitRuntime[] = [];
  readonly #nodes = new Map<string, IDependencyNode>();
  readonly #disabled: ReadonlySet<string>;
  readonly #known = new Set<string>();
  readonly #controls: Record<string, IControlInterface | undefined> = {};
  readonly #host: IRuntimeHost;
  readonly #router: IPacketRouter;
  readonly #statuses = createStore<Readonly<Record<string, ILifecycleSnapshot>>>({});
  readonly #ids: TIdFactory;
  readonly #now: () => number;
  readonly #onError: (error: unknown, unitId: string) => void;
  #chain: Promise<void> = Promise.resolve();
  #reconcileQueued = false;
  #started = false;
  #stopping = false;
  #stopRoutes: (() => void) | null = null;
  readonly #routes: IRouteSource | null | undefined;
  #pageChanges: Promise<void> = Promise.resolve();
  #path: string | null = null;

  /**
   * @summary Creates the kernel and checks the dependency graph. No unit starts until `start`.
   * @param {TSubsystems} subsystems Every subsystem of the platform.
   * @param {IKernelOptions} [options] Router, persistence, error handling, ids, clock, the disabled units and processor options.
   * @throws {DependencyCycleError} When required dependencies form a cycle.
   * @throws {UnitDefinitionError} For invalid unit ids, or a centralized subsystem that requires a featurized one.
   * @throws {DuplicateUnitError} When two units have the same id. It extends `UnitDefinitionError`.
   * @throws {CentralizedDisableError} When the option `disabled` lists a centralized subsystem.
   * @throws {ProcessorDefinitionError} For an invalid processor definition, or duplicate processor ids.
   */
  constructor(subsystems: TSubsystems, options: IKernelOptions = {}) {
    this.#ids = options.ids ?? (() => crypto.randomUUID());
    this.#routes = options.routes;
    this.#now = options.now ?? Date.now;
    const random = options.random ?? secureRandom;
    this.#onError =
      options.onError ?? ((error, unitId) => console.error(`[kernel] ${unitId}:`, error));

    this.#disabled = new Set(options.disabled ?? []);
    this.#host = {
      unmet: (runtime) => this.#unmet(runtime),
      runtime: (id) => this.#runtimes.get(id),
      changed: (runtime, reconcile) => this.#changed(runtime, reconcile),
      reportError: (error, unitId) => this.#onError(error, unitId),
      now: () => this.#now(),
      ids: () => this.#ids(),
      random: () => random(),
      port: (runtime) => this.#port(runtime),
      persistence: options.persistence,
      schedule: options.schedule,
      processors: options.processors,
      statuses: this.#statuses.view,
    };

    this.#register(subsystems, true);
    this.#router = (options.router ?? directRouter)(this as Kernel);
  }

  /**
   * @summary Builds and checks the runtimes of new subsystems, then adds them. Nothing changes when a check fails.
   * @param {readonly ISubsystemDefinition[]} definitions The new subsystems.
   * @param {boolean} known `true` at construction: the units are known (ARCHITECTURE §24.3).
   * @returns {UnitRuntime[]} The runtimes of the new subsystems.
   * @throws {DuplicateUnitError} When an id is in the kernel already, or twice in the new units.
   * @throws {UnitDefinitionError} For an invalid id, or a centralized subsystem that requires a featurized one.
   * @throws {CentralizedDisableError} When the option `disabled` lists a new centralized subsystem.
   * @throws {ProcessorDefinitionError} For an invalid processor definition, or duplicate processor ids.
   * @throws {DependencyCycleError} When required dependencies form a cycle.
   * @internal
   */
  #register(definitions: readonly ISubsystemDefinition[], known: boolean): UnitRuntime[] {
    const roots: UnitRuntime[] = [];
    const added = new Map<string, UnitRuntime>();
    const nodes: IDependencyNode[] = [];
    /**
     * @throws {DuplicateUnitError} When two units have the same id.
     */
    const visit = (runtime: UnitRuntime) => {
      if (this.#runtimes.has(runtime.id) || added.has(runtime.id))
        throw new DuplicateUnitError(runtime.id);
      added.set(runtime.id, runtime);
      runtime.features.forEach(visit);
    };
    for (const definition of definitions) {
      const runtime = new UnitRuntime(definition as IUnitDefinition, null, this.#host);
      roots.push(runtime);
      visit(runtime);
    }
    const lookup = (id: string) => this.#runtimes.get(id) ?? added.get(id);

    // Inside a group, a target names a member of the same group first (ARCHITECTURE §26.3.2).
    for (const runtime of added.values()) {
      const group = runtime.root.definition as ISubsystemDefinition;
      runtime.resolveRequires((target) => {
        const local = `${group.id}/${target}`;
        return group.group === true && runtime.root !== runtime && lookup(local) ? local : target;
      });
      const implicitParent = runtime.parent
        ? [{ target: runtime.parent.id, when: UNIT_STATUS.INITIALIZING }]
        : [];
      nodes.push({ id: runtime.id, requires: [...implicitParent, ...runtime.requires] });
    }

    // Centralized subsystems are infrastructure: they may only require each other.
    // A centralized member and a group that holds one count too (ARCHITECTURE §26.3).
    for (const runtime of [...this.#runtimes.values(), ...added.values()]) {
      if (!runtime.centralized) continue;
      if (this.#disabled.has(runtime.id)) throw new CentralizedDisableError(runtime.id);
      for (const dependency of runtime.requires) {
        const target = lookup(dependency.target);
        if (isRequired(dependency) && target && !target.owner.centralized) {
          throw new UnitDefinitionError(
            `Centralized subsystem "${runtime.id}" cannot require "${dependency.target}": it is not centralized.`,
          );
        }
      }
    }

    // Throws on a required cycle, before anything changes.
    const order = new DependencyGraph([...this.#nodes.values(), ...nodes]).order();

    for (const [id, runtime] of added) {
      this.#runtimes.set(id, runtime);
      if (known) this.#known.add(id);
      this.#defineControl(id);
      if (this.#disabled.has(id)) runtime.markDisabled(DISABLED_REASON);
    }
    for (const node of nodes) this.#nodes.set(node.id, node);
    this.#roots.push(...roots);
    this.#order = order.map((id) => this.#runtimes.get(id)!);
    this.#statuses.set({
      ...this.#statuses.view.getSnapshot(),
      ...Object.fromEntries([...added].map(([id, runtime]) => [id, runtime.snapshot])),
    });
    return roots;
  }

  /**
   * @summary Adds the property of one unit to `controls`. It reads the control at each access.
   * @internal
   */
  #defineControl(id: string): void {
    Object.defineProperty(this.#controls, id, {
      get: () => this.#runtimes.get(id)?.control,
      enumerable: true,
      configurable: true,
    });
  }

  /**
   * @summary The control interface of every unit, by full id (ARCHITECTURE §24.3).
   * @description A known unit (from the constructor) always has its property,
   * and the value is `undefined` while the unit does not run. A unit that
   * `load` adds has its property only while it is loaded. Each access reads
   * the current control, so read it again after a restart.
   * @example
   * Using a known unit
   * ```ts
   * const counter = kernel.controls.counter; // TCounterControl | undefined
   * if (isControlInterface(counter)) counter.commands.increment();
   * ```
   * @returns {TKernelControls<TControlsOf<TSubsystems>, TOptional>} The controls.
   */
  get controls(): TKernelControls<TControlsOf<TSubsystems>, TOptional> {
    return this.#controls as TKernelControls<TControlsOf<TSubsystems>, TOptional>;
  }

  /**
   * @summary Tells whether the kernel has a unit with this id now.
   * @example
   * Loading a subsystem one time
   * ```ts
   * if (!kernel.has('cart')) await kernel.load(cart);
   * ```
   * @param {string} id A subsystem id or `subsystem/feature`.
   * @returns {boolean} `true` when the unit is registered.
   */
  has(id: string): boolean {
    return this.#runtimes.has(id);
  }

  /**
   * @summary Adds a subsystem and its features after construction (ARCHITECTURE §24.2).
   * @description The kernel checks the new units with the rules of the
   * constructor. If a check fails, the kernel does not change. When the kernel
   * runs, the subsystem starts at once. Before `start`, it starts with the
   * boot. A unit with a missing required dependency waits for it. A loaded unit
   * cannot replace a unit with the same id: unload that unit first.
   * @example
   * Loading a module of the application on demand
   * ```ts
   * const cart = await kernel.load(createCart());
   * cart.control?.commands.add(item);
   * ```
   * @template TDefinition The definition.
   * @param {TDefinition} definition The subsystem.
   * @returns {Promise<IUnitHandle<TControlOf<TDefinition>>>} The handle of the subsystem, after its start attempt.
   * @throws {KernelStoppedError} After `stop`.
   * @throws {DuplicateUnitError} When the kernel has a unit with the same id.
   * @throws {UnitDefinitionError} For an invalid id, or a centralized subsystem that requires a featurized one.
   * @throws {CentralizedDisableError} When the option `disabled` lists the subsystem and it is centralized.
   * @throws {ProcessorDefinitionError} For an invalid processor definition.
   * @throws {DependencyCycleError} When the new subsystem closes a cycle of required dependencies.
   */
  async load<const TDefinition extends ISubsystemDefinition>(
    definition: TDefinition,
  ): Promise<IUnitHandle<TControlOf<TDefinition>>> {
    if (this.#stopping) throw new KernelStoppedError(definition.id);
    const [root] = this.#register([definition], false);
    if (this.#started) {
      await root!.start();
      await this.settled();
    }
    return this.#handle<TControlOf<TDefinition>>(root!);
  }

  /**
   * @summary Destroys a subsystem and its features, and removes them (ARCHITECTURE §24.2).
   * @description A running unit that required it is suspended until a
   * subsystem with the same id loads again. The id is then free. The
   * property of a known unit stays in `controls`, with the value `undefined`.
   * @example
   * Replacing a subsystem
   * ```ts
   * await kernel.unload('cart');
   * await kernel.load(createCart({ currency: 'EUR' }));
   * ```
   * @param {string} id The id of a subsystem.
   * @returns {Promise<void>} Resolves after the subsystem is gone and the dependents changed.
   * @throws {UnknownUnitError} For an id that the kernel does not have.
   * @throws {UnitDefinitionError} For a feature or a member of a group: disable it instead.
   * @throws {CentralizedDestroyError} For a centralized subsystem, or a group with a centralized member: only the platform destroys those.
   */
  async unload(id: string): Promise<void> {
    const runtime = this.#runtimes.get(id);
    if (!runtime) throw new UnknownUnitError(`Unknown unit "${id}".`);
    if (runtime.parent) {
      throw new UnitDefinitionError(
        runtime.isSubsystem
          ? `"${id}" is a member of a group: disable it, or unload the group.`
          : `"${id}" is a feature: only a subsystem can be unloaded. Disable the feature instead.`,
      );
    }
    if (runtime.centralized) {
      throw new CentralizedDestroyError(
        `"${id}" is centralized: only the platform can destroy it.`,
      );
    }
    await runtime.destroy();
    const removed = new Set<string>();
    const collect = (unit: UnitRuntime) => {
      removed.add(unit.id);
      unit.features.forEach(collect);
    };
    collect(runtime);
    for (const unitId of removed) {
      this.#runtimes.delete(unitId);
      this.#nodes.delete(unitId);
      if (!this.#known.has(unitId)) delete this.#controls[unitId];
    }
    this.#roots.splice(this.#roots.indexOf(runtime), 1);
    this.#order = this.#order.filter((unit) => !removed.has(unit.id));
    const statuses = { ...this.#statuses.view.getSnapshot() };
    for (const unitId of removed) delete statuses[unitId];
    this.#statuses.set(statuses);
    await this.settled();
  }

  /**
   * @summary Every unit's lifecycle snapshot, keyed by full id.
   * @returns {IView<Readonly<Record<string, ILifecycleSnapshot>>>} The view.
   */
  get statuses(): IView<Readonly<Record<string, ILifecycleSnapshot>>> {
    return this.#statuses.view;
  }

  /**
   * @summary The ids of every registered unit, in boot order.
   * @returns {readonly string[]} Subsystem and feature ids.
   */
  get unitIds(): readonly string[] {
    return this.#order.map((r) => r.id);
  }

  /**
   * @summary Starts every subsystem: centralized ones first, each group in dependency order.
   * @description Calling it again has no effect.
   * @returns {Promise<void>} Resolves once every unit that can start has started.
   */
  async start(): Promise<void> {
    if (this.#started) return;
    this.#started = true;

    /**
     * Returns the index (pointer) for a runtime based on its kind.
     * @param kind the kind of the runtime ('centralized' or 'featurized')
     * @returns The index (0 for centralized, 1 for featurized)
     */
    const runtimePtr = (kind: TSubsystemKind) => (kind === SUBSYSTEM_KIND.CENTRALIZED ? 0 : 1);

    /**
     * Groups a runtime by its root, by pushing it to the destination array if it has no parent.
     * @param src the runtime being checked
     * @param dst the array to which the runtime should be pushed if it has no parent
     */
    const groupByRoot = (src: UnitRuntime, dst: UnitRuntime[]) => {
      if (!src.parent) dst.push(src);
    };

    /**
     * Aggregates runtimes by their root, grouping them into centralized and featurized arrays.
     * @param aggregated The current aggregated arrays of centralized and featurized runtimes
     * @param current The current runtime being processed
     * @returns The updated aggregated arrays of centralized and featurized runtimes
     */
    const aggregateRootRuntimes = (
      aggregated: [UnitRuntime[], UnitRuntime[]],
      current: UnitRuntime,
    ): typeof aggregated => {
      const kind = current.root.centralized
        ? SUBSYSTEM_KIND.CENTRALIZED
        : SUBSYSTEM_KIND.FEATURIZED;
      groupByRoot(current, aggregated[runtimePtr(kind)]);
      return aggregated;
    };

    // Centralized subsystems first (ARCHITECTURE §12), each group in dependency order.
    const [centralized, featurized] = this.#order.reduce<[UnitRuntime[], UnitRuntime[]]>(
      aggregateRootRuntimes,
      [[], []],
    );
    for (const runtime of centralized) await runtime.start();
    for (const runtime of featurized) await runtime.start();
    await this.settled();

    const routes =
      this.#routes !== undefined
        ? this.#routes
        : hasBrowserHistory()
          ? createBrowserRouteSource()
          : null;
    this.#path = routes?.current() ?? null;
    this.#stopRoutes = routes?.subscribe((path) => void this.changePage(path)) ?? null;
  }

  /**
   * @summary Ends Page scope: every running Page-scope subsystem handles the new path, or restarts as a new page.
   * @description The route source calls it. Changes run one after the other.
   * The same path again does nothing.
   * @example
   * From a router that the kernel does not know
   * ```ts
   * router.afterEach((to) => kernel.changePage(to.path));
   * ```
   * @param {string} path The new path.
   * @returns {Promise<void>} Resolves when every Page-scope subsystem handled it.
   */
  changePage(path: string): Promise<void> {
    this.#pageChanges = this.#pageChanges.then(async () => {
      if (this.#stopping || path === this.#path) return;
      this.#path = path;
      for (const runtime of this.#order) {
        if (runtime.isSubsystem && runtime.subsystem.scope === SCOPE.PAGE)
          await runtime.changePage(path);
      }
      await this.settled();
    });
    return this.#pageChanges;
  }

  /**
   * @summary Destroys every subsystem: the featurized ones, then the centralized ones, each group in reverse boot order.
   * @returns {Promise<void>} Resolves once every subsystem is `DESTROYED`.
   */
  async stop(): Promise<void> {
    this.#stopRoutes?.();
    this.#stopRoutes = null;
    await this.#pageChanges;
    await this.settled();
    this.#stopping = true;
    // The mirror of start: featurized subsystems first, then (after the Queue has
    // delivered what they sent) the centralized ones, each group in reverse order.
    const roots = [...this.#order].reverse().filter((runtime) => !runtime.parent);
    for (const runtime of roots) if (!runtime.centralized) await runtime.destroy();
    // A delivery that never ends (a request without a reply) must not hold the stop.
    let cancel = () => {};
    await Promise.race([
      this.#router.idle?.(),
      new Promise<void>((resolve) => (cancel = after(2_000, resolve))),
    ]);
    cancel();
    await this.settled();
    for (const runtime of roots) if (runtime.centralized) await runtime.destroy();
  }

  /**
   * @summary Waits until dependency reconciliation has finished.
   * @returns {Promise<void>} Resolves when no reconciliation is pending.
   */
  async settled(): Promise<void> {
    let current: Promise<void>;
    do {
      current = this.#chain;
      await current;
    } while (current !== this.#chain || this.#reconcileQueued);
  }

  /**
   * @summary Returns a handle on a unit that the kernel knows at construction.
   * @template K The id, one of the literal ids of the constructor.
   * @param {K} id A subsystem id or `subsystem/feature`.
   * @returns {IUnitHandle} The handle, with the precise type of the control.
   * @throws {UnknownUnitError} When the unit was unloaded.
   */
  unit<K extends keyof TControlsOf<TSubsystems> & string>(
    id: K,
  ): IUnitHandle<
    TControlsOf<TSubsystems>[K] extends IControlInterface
      ? TControlsOf<TSubsystems>[K]
      : IControlInterface
  >;
  /**
   * @summary Returns a handle on a unit that the application declared for a later load.
   * @template K The id, one of the keys of `TOptional`.
   * @param {K} id A subsystem id or `subsystem/feature`.
   * @returns {IUnitHandle} The handle, with the precise type of the control.
   * @throws {UnknownUnitError} When the unit is not loaded.
   */
  unit<K extends Exclude<keyof TOptional, keyof TControlsOf<TSubsystems>> & string>(
    id: K,
  ): IUnitHandle<TOptional[K] extends IControlInterface ? TOptional[K] : IControlInterface>;
  /**
   * @summary Returns a handle on a unit.
   * @template C The unit's control interface type.
   * @param {string} id A subsystem id or `subsystem/feature`.
   * @returns {IUnitHandle<C>} The handle.
   * @throws {UnknownUnitError} For an unknown id.
   */
  unit<C extends IControlInterface = IControlInterface>(id: string): IUnitHandle<C>;
  /**
   * @summary Returns a handle on a unit: the implementation of the three signatures.
   * @param {string} id A subsystem id or `subsystem/feature`.
   * @returns {IUnitHandle} The handle.
   * @throws {UnknownUnitError} For an id that the kernel does not have.
   */
  unit(id: string): IUnitHandle {
    const runtime = this.#runtimes.get(id);
    if (!runtime) throw new UnknownUnitError(`Unknown unit "${id}".`);
    return this.#handle(runtime);
  }

  /**
   * @summary Builds the handle of a runtime.
   * @internal
   */
  #handle<C extends IControlInterface = IControlInterface>(runtime: UnitRuntime): IUnitHandle<C> {
    const id = runtime.id;
    return {
      id,
      lifecycle: runtime.lifecycle.view,
      get control() {
        return runtime.control as C | undefined;
      },
      restart: async () => {
        await runtime.start();
        await this.settled();
      },
      suspend: async (reason = 'Suspended.') => {
        await runtime.suspend(reason);
        await this.settled();
      },
      resume: async () => {
        await runtime.resume();
        await this.settled();
      },
      disable: async (reason = DISABLED_REASON) => {
        if (runtime.centralized) {
          throw new CentralizedDisableError(id);
        }
        await runtime.disable(reason);
        await this.settled();
      },
      enable: async () => {
        await runtime.enable(this.#started && !this.#stopping);
        await this.settled();
      },
      destroy: async () => {
        if (runtime.centralized) {
          throw new CentralizedDestroyError(
            `"${id}" is centralized: only the platform can destroy it.`,
          );
        }
        await runtime.destroy();
        runtime.parent?.refresh();
        await this.settled();
      },
    };
  }

  /**
   * @summary Lists the runtimes of the subsystems, the members of the groups included, in registration order.
   * @internal
   */
  #subsystems(): UnitRuntime[] {
    return this.#roots.flatMap((root) =>
      root.subsystem.group === true ? [root, ...root.features] : [root],
    );
  }

  /**
   * @summary Returns a subsystem's scope.
   * @description Routers use it to check the send rule for envelopes they did not build.
   * A member of a group has its own scope (ARCHITECTURE §26.3).
   * @param {string} id A subsystem id, or the full id of a member (`state/settings`).
   * @returns {TScope | undefined} The scope, or `undefined` for an unknown id or a feature that is not a member.
   */
  scopeOf(id: string): TScope | undefined {
    const runtime = this.#runtimes.get(id);
    return runtime?.isSubsystem ? runtime.subsystem.scope : undefined;
  }

  /**
   * @summary Lists the running subsystems that receive an event.
   * @description Running subsystems with a `receive` handler that list
   * `eventId` in `subscribes`, in registration order.
   * @param {string} eventId The event id.
   * @returns {string[]} Their ids.
   */
  subscribers(eventId: string): string[] {
    return this.#subsystems()
      .filter(
        (runtime) =>
          runtime.running &&
          runtime.subsystem.receive !== undefined &&
          runtime.subsystem.subscribes?.includes(eventId) === true,
      )
      .map((runtime) => runtime.id);
  }

  /**
   * @summary Delivers an envelope to one subsystem and resolves with its reply.
   * @description
   * Delivers to `metadata.target`, or to `options.to` (used to hand a
   * broadcast to one subscriber). Stamps a `delivered` fingerprint, calls the
   * subsystem's `receive`, and passes the packet's final trail to
   * `options.onTrail`. With `options.clone`, the subsystem receives its own
   * copy of the payload.
   * @param {IPacketEnvelope} envelope The envelope.
   * @param {object} [options] `to`: the subsystem to deliver to; `clone`: give it a copy; `onTrail`: receives the trail after `receive` returns or throws.
   * @returns {Promise<unknown>} The subsystem's reply.
   * @throws {UnitUnavailableError} When the target is unknown, a feature that is not a member, not running, or has no `receive`.
   * @throws {PacketExpiredError} When the envelope's time to live has passed.
   */
  async deliver(
    envelope: IPacketEnvelope,
    options: {
      readonly to?: string;
      readonly clone?: boolean;
      readonly onTrail?: (trail: IFingerprintTrail) => void;
    } = {},
  ): Promise<unknown> {
    const targetId = options.to ?? envelope.metadata.target;
    const runtime = targetId === null ? undefined : this.#runtimes.get(targetId);
    if (!runtime || !runtime.isSubsystem) {
      throw new UnitUnavailableError(
        String(targetId),
        runtime ? 'features are not addressable' : 'unknown',
      );
    }
    if (!runtime.running) throw new UnitUnavailableError(runtime.id, runtime.status);
    this.#assertFresh(envelope);
    const receive = runtime.subsystem.receive;
    if (!receive) throw new UnitUnavailableError(runtime.id, 'it does not receive packets');

    const packet = new Packet(envelope, { clone: options.clone });
    packet.stamp(makeFingerprint(runtime.id, 'delivered', { timestamp: this.#now() }));
    try {
      return await receive.call(runtime.subsystem, packet, runtime.context!);
    } finally {
      options.onTrail?.(packet.header.fingerprints);
    }
  }

  /**
   * @summary Delivers a broadcast to every running subscriber, each with its own payload copy.
   * @description The sender does not receive its own broadcast. A subscriber
   * that throws is reported through `onError`, not propagated to the sender.
   * @param {IPacketEnvelope} envelope The envelope, with `metadata.target` `null`.
   * @returns {Promise<void>} Resolves once every subscriber has handled it.
   * @throws {PacketExpiredError} When the envelope's time to live has passed.
   */
  async broadcast(envelope: IPacketEnvelope): Promise<void> {
    this.#assertFresh(envelope);
    for (const runtime of this.#subsystems()) {
      const subsystem = runtime.subsystem;
      if (
        runtime.id === envelope.metadata.source ||
        !runtime.running ||
        !subsystem.receive ||
        !subsystem.subscribes?.includes(envelope.eventId)
      ) {
        continue;
      }
      const packet = new Packet(envelope, { clone: true });
      packet.stamp(makeFingerprint(runtime.id, 'delivered', { timestamp: this.#now() }));
      try {
        await subsystem.receive(packet, runtime.context!);
      } catch (error) {
        this.#onError(error, runtime.id);
      }
    }
  }

  /**
   * @summary Rejects envelopes whose time to live has passed.
   * @internal
   * @throws {PacketExpiredError} When a packet's time to live has passed before delivery.
   */
  #assertFresh(envelope: IPacketEnvelope): void {
    const { ttl, timestamp, messageId } = envelope.metadata;
    if (ttl !== undefined && this.#now() > timestamp + ttl) {
      throw new PacketExpiredError(`Packet ${messageId} expired before delivery.`);
    }
  }

  /**
   * @summary Lists a unit's unmet required dependencies (and its parent, for a feature).
   * @internal
   */
  #unmet(runtime: UnitRuntime): string[] {
    const unmet: string[] = [];
    const parent = runtime.parent;
    if (parent && !(parent.status === UNIT_STATUS.INITIALIZING || parent.running))
      unmet.push(parent.id);
    for (const dependency of runtime.requires) {
      if (!isRequired(dependency)) continue;
      const target = this.#runtimes.get(dependency.target);
      const met =
        target !== undefined &&
        (target.running ||
          (dependency.when === UNIT_STATUS.INITIALIZING &&
            target.status === UNIT_STATUS.INITIALIZING));
      if (!met) unmet.push(dependency.target);
    }
    return unmet;
  }

  /**
   * @summary Publishes a unit's new snapshot and, when asked, queues one reconciliation.
   * @internal
   */
  #changed(runtime: UnitRuntime, reconcile: boolean): void {
    this.#statuses.set({ ...this.#statuses.view.getSnapshot(), [runtime.id]: runtime.snapshot });
    if (!reconcile || !this.#started || this.#stopping || this.#reconcileQueued) return;
    this.#reconcileQueued = true;
    this.#chain = this.#chain.then(async () => {
      this.#reconcileQueued = false;
      await this.#reconcile();
    });
  }

  /**
   * @summary Starts waiting units whose dependencies are met, and suspends or resumes on dependency changes.
   * @internal
   */
  async #reconcile(): Promise<void> {
    if (this.#stopping) return;
    for (const runtime of this.#order) {
      const unmet = this.#unmet(runtime);
      // Only units already asked to start (waiting ones): the boot loop owns the rest.
      if (runtime.status === UNIT_STATUS.UNINITIALIZED && runtime.startRequested) {
        await runtime.start();
      } else if (runtime.running && unmet.length > 0) {
        await runtime.suspend(`Waiting for ${unmet.join(', ')}.`, true);
      } else if (
        runtime.status === UNIT_STATUS.SUSPENDED &&
        runtime.suspendedForDependencies &&
        unmet.length === 0
      ) {
        await runtime.resume();
      }
    }
  }

  /**
   * @summary Builds a unit's packet port: envelope, send rule, `sent` fingerprint, router.
   * @internal
   */
  #port(runtime: UnitRuntime): IPacketPort {
    // A feature sends as its owner: the subsystem, or the member of a group, above it.
    const root = runtime.owner;
    const componentId = runtime === root ? null : runtime.id.slice(root.id.length + 1);
    const prepare = <P>(draft: IOutgoingPacket<P>, correlationId?: string): IPacketEnvelope<P> => {
      const { scope } = root.subsystem;
      const envelope = createEnvelope(draft, {
        source: root.id,
        scope,
        ids: this.#ids,
        now: this.#now,
        correlationId,
      });
      assertSendAllowed({
        sender: root.id,
        senderScope: scope,
        packetScope: envelope.metadata.scope,
        target: envelope.metadata.target,
      });
      const sent = makeFingerprint(root.id, 'sent', { componentId, timestamp: this.#now() });
      return { ...envelope, fingerprints: appendFingerprint(envelope.fingerprints, sent) };
    };
    return {
      send: async (draft) => {
        await this.#router.route(prepare(draft), false);
      },
      request: async <R>(draft: IOutgoingPacket & { readonly target: string }) =>
        (await this.#router.route(prepare(draft, this.#ids()), true)) as R,
    };
  }
}

/**
 * @summary Turns a thrown value into a lifecycle reason.
 * @internal
 */
const describeError = (error: unknown): string =>
  error instanceof Error ? error.message : String(error);

/**
 * @summary The live instance of one unit definition.
 *
 * @description
 * Owns the unit's `Lifecycle`, {@linkcode IStateCell}, processor
 * runners, feature runtimes, disposers and context, and implements every
 * lifecycle operation: `start` (or restart), `fail`, `halt`, `busy`,
 * `suspend`, `resume`, `disable`, `enable`, `refresh` and `destroy`. None of
 * them throw: failures end in `FAILED` and are reported to the host.
 *
 * The kernel creates one per subsystem (with `parent: null`) and one per
 * feature, and is its only caller. Applications see it through
 * `kernel.unit(id)`.
 *
 * @example
 * Example 1: How the kernel builds runtimes
 * ```ts
 * const runtime = new UnitRuntime(definition, null, host);
 * runtime.features; // one runtime per feature, built recursively
 * ```
 *
 * @example
 * Example 2: Starting and destroying
 * ```ts
 * await runtime.start();   // READY, DEGRADED, FAILED, or still waiting
 * await runtime.destroy(); // DESTROYED, persisted state saved
 * ```
 *
 * @internal
 */
export class UnitRuntime {
  /** The full id: `subsystem` or `subsystem/feature`. */
  readonly id: string;
  /** The unit's lifecycle. */
  readonly lifecycle: Lifecycle;
  /** The unit's state. Kept across restarts. */
  readonly state: IStateCell<object>;
  /** One runtime per feature, in declaration order. */
  readonly features: readonly UnitRuntime[];

  #requires: readonly IDependency[];
  /** The target of each dependency, as the definition names it, then the full id it resolves to. */
  #targets = new Map<string, string>();
  #control: IControlInterface | undefined;
  #processors = new Map<string, ProcessorRunner>();
  #context: IUnitContext<object> | null = null;
  #disposers: TDisposer[] = [];
  #abort: AbortController | null = null;
  #suspendedForDependencies = false;
  #initialized = false;
  #stopAutosave: (() => Promise<void> | undefined) | null = null;
  #startRequested = false;
  #initializing: Promise<void> | null = null;

  /**
   * @param {IUnitDefinition} definition The unit's definition.
   * @param {UnitRuntime | null} parent The parent runtime, or `null` for a subsystem.
   * @param {IRuntimeHost} host The kernel.
   * @throws {UnitDefinitionError} For an empty id, or an id containing `/`.
   * @throws {ProcessorDefinitionError} For an invalid processor definition, or duplicate processor ids.
   */
  constructor(
    readonly definition: IUnitDefinition,
    readonly parent: UnitRuntime | null,
    private readonly host: IRuntimeHost,
  ) {
    if (definition.id.includes('/') || definition.id === '') {
      throw new UnitDefinitionError(
        `Invalid unit id "${definition.id}": it must be non-empty and contain no "/".`,
      );
    }
    this.id = parent ? `${parent.id}/${definition.id}` : definition.id;
    const subsystem = definition as Partial<ISubsystemDefinition>;
    if (parent && subsystem.group === true) {
      throw new UnitDefinitionError(
        `[${this.id}] A group cannot be inside another unit: groups are one level deep.`,
      );
    }
    if (parent && (parent.definition as ISubsystemDefinition).group === true) {
      if (subsystem.scope === undefined || subsystem.kind === undefined) {
        throw new UnitDefinitionError(
          `[${this.id}] A member of a group is a subsystem: give it a scope and a kind.`,
        );
      }
    }
    this.lifecycle = new Lifecycle(this.id);
    this.#requires = definition.requires ?? [];
    this.state = createStateCell(this.id, definition.state, host.schedule);
    this.features = (definition.features ?? []).map((f) => new UnitRuntime(f, this, host));
    const processorIds = (definition.processors ?? []).map((def) => {
      validateProcessorDef(def);
      return def.id;
    });
    if (new Set(processorIds).size !== processorIds.length) {
      throw new ProcessorDefinitionError(`[${this.id}] Processor ids must be unique.`);
    }
  }

  /**
   * @summary The subsystem this unit belongs to (itself, for a subsystem).
   * @returns {UnitRuntime} The root runtime.
   */
  get root(): UnitRuntime {
    return this.parent ? this.parent.root : this;
  }

  /**
   * @summary The dependencies of the unit, with each target as a full id.
   * @description Inside a group, a target names a member of the same group
   * first: in a member of `state`, `device` is `state/device` (ARCHITECTURE §26.3.2).
   * @returns {readonly IDependency[]} The dependencies.
   */
  get requires(): readonly IDependency[] {
    return this.#requires;
  }

  /**
   * @summary Resolves the targets of the dependencies to full ids. The kernel calls it once, when it registers the unit.
   * @param {(target: string) => string} resolve Gives the full id of a target.
   * @returns {void} Nothing.
   */
  resolveRequires(resolve: (target: string) => string): void {
    this.#targets.clear();
    this.#requires = (this.definition.requires ?? []).map((dependency) => {
      const target = resolve(dependency.target);
      this.#targets.set(dependency.target, target);
      this.#targets.set(target, target);
      return target === dependency.target ? dependency : { ...dependency, target };
    });
  }

  /**
   * @summary Tells whether the unit is a subsystem: a unit without a parent, or a member of a group (ARCHITECTURE §26.3).
   * @returns {boolean} `true` for a subsystem.
   */
  get isSubsystem(): boolean {
    return this.parent === null || (this.parent.definition as ISubsystemDefinition).group === true;
  }

  /**
   * @summary The subsystem that this unit belongs to: itself for a subsystem, else the nearest one above it.
   * @description A feature sends packets with the identity and the scope of its owner.
   * @returns {UnitRuntime} The runtime of the subsystem.
   */
  get owner(): UnitRuntime {
    return this.isSubsystem ? this : this.parent!.owner;
  }

  /**
   * @summary Tells whether the unit is centralized: a centralized subsystem, or a group with a centralized member.
   * @description A feature that is not a member is never centralized: it can be disabled.
   * @returns {boolean} `true` for a centralized subsystem or group.
   */
  get centralized(): boolean {
    if (!this.isSubsystem) return false;
    const definition = this.definition as ISubsystemDefinition;
    if (definition.kind === SUBSYSTEM_KIND.CENTRALIZED) return true;
    return definition.group === true && this.features.some((member) => member.centralized);
  }

  /**
   * @summary The current status.
   * @returns {TUnitStatus} The lifecycle's status.
   */
  get status(): TUnitStatus {
    return this.lifecycle.status;
  }

  /**
   * @summary The current lifecycle snapshot.
   * @returns {ILifecycleSnapshot} The snapshot.
   */
  get snapshot(): ILifecycleSnapshot {
    return this.lifecycle.view.getSnapshot();
  }

  /**
   * @summary Tells whether the unit is running (`READY`, `BUSY` or `DEGRADED`).
   * @returns {boolean} `true` while running.
   */
  get running(): boolean {
    return isRunningStatus(this.status);
  }

  /**
   * @summary The control interface while running.
   * @returns {IControlInterface | undefined} The control interface, or `undefined` when not running.
   */
  get control(): IControlInterface | undefined {
    return this.running ? this.#control : undefined;
  }

  /**
   * @summary The context while initialized.
   * @returns {IUnitContext<object> | null} The context, or `null` before start and after teardown.
   */
  get context(): IUnitContext<object> | null {
    return this.#context;
  }

  /**
   * @summary Tells whether `start` was ever called: the unit is booting, running, or waiting.
   * @returns {boolean} `false` for a unit the boot has not reached yet.
   */
  get startRequested(): boolean {
    return this.#startRequested;
  }

  /**
   * @summary Tells whether the kernel suspended this unit because a dependency stopped.
   * @returns {boolean} `true` when the suspension should end once the dependency runs again.
   */
  get suspendedForDependencies(): boolean {
    return this.#suspendedForDependencies;
  }

  /**
   * @summary The subsystem definition this unit belongs to.
   * @returns {ISubsystemDefinition} The root's definition.
   */
  get subsystem(): ISubsystemDefinition {
    return this.owner.definition as ISubsystemDefinition;
  }

  /**
   * @summary Starts (or restarts, from `FAILED`) the unit when its dependencies are met.
   * @description Records `waitingFor` when they are not. Never throws: a
   * failing processor, initializer, or control factory leaves the unit
   * `FAILED`, after a full teardown.
   * @returns {Promise<void>} Resolves when the start attempt is over.
   */
  async start(): Promise<void> {
    if (this.status !== UNIT_STATUS.UNINITIALIZED && this.status !== UNIT_STATUS.FAILED) return;
    this.#startRequested = true;

    const unmet = this.host.unmet(this);
    if (unmet.length > 0) {
      if (this.status === UNIT_STATUS.UNINITIALIZED) {
        const current = this.snapshot.waitingFor;
        if (current.join() !== unmet.join()) {
          this.lifecycle.wait(unmet);
          this.host.changed(this, false);
        }
      }
      return;
    }

    const attempt = this.#initialize();
    this.#initializing = attempt;
    try {
      await attempt;
    } finally {
      if (this.#initializing === attempt) this.#initializing = null;
    }
  }

  /**
   * @summary Marks a unit that has not started as `DISABLED` (the kernel option `disabled`).
   * @param {string} reason The lifecycle reason.
   */
  markDisabled(reason: string): void {
    if (this.status === UNIT_STATUS.UNINITIALIZED)
      this.lifecycle.transition(UNIT_STATUS.DISABLED, { reason });
  }

  /**
   * @summary Switches the unit off on purpose (ARCHITECTURE §24.1).
   * @description Waits for a start that runs, tears the unit down, saves its
   * persisted state, and moves it to `DISABLED`. A disabled, destroying or
   * destroyed unit does not change.
   * @param {string} reason The lifecycle reason.
   * @returns {Promise<void>} Resolves once `DISABLED`.
   */
  async disable(reason: string): Promise<void> {
    while (this.#initializing) await this.#initializing;
    const status = this.status;
    if (
      status === UNIT_STATUS.DISABLED ||
      status === UNIT_STATUS.DESTROYING ||
      status === UNIT_STATUS.DESTROYED
    ) {
      return;
    }
    if (status !== UNIT_STATUS.UNINITIALIZED) {
      await this.#teardown();
      await this.#save();
    }
    this.#transition(UNIT_STATUS.DISABLED, { reason });
    this.parent?.refresh();
  }

  /**
   * @summary Switches a disabled unit on again: `UNINITIALIZED`, then a start when `start` is `true`.
   * @param {boolean} start `true` when the kernel runs, so the unit starts at once.
   * @returns {Promise<void>} Resolves after the start attempt.
   */
  async enable(start: boolean): Promise<void> {
    if (this.status !== UNIT_STATUS.DISABLED) return;
    this.#transition(UNIT_STATUS.UNINITIALIZED);
    if (start) await this.start();
    else this.parent?.refresh();
  }

  /**
   * @summary Starts a running or suspended Page-scope unit again, as a new page (ARCHITECTURE §22.1).
   * @description Tears it down, sets its state back to the initial value
   * (persisted keys are restored again), and initializes it. The reason of the
   * lifecycle snapshot is `reason`.
   * @param {string} reason The lifecycle reason, for example `route`.
   * @returns {Promise<void>} Resolves when the new start attempt is over.
   */
  async renew(reason: string): Promise<void> {
    if (!this.running && this.status !== UNIT_STATUS.SUSPENDED) return;
    await this.#teardown();
    this.state.reset();
    this.#initialized = false;
    await this.#initialize(reason);
  }

  /**
   * @summary Tells a Page-scope unit that the path changed: `pageChange`, or a renew.
   * @param {string} path The new path.
   * @returns {Promise<void>} Resolves when the change is handled.
   */
  async changePage(path: string): Promise<void> {
    if (!this.running && this.status !== UNIT_STATUS.SUSPENDED) return;
    const handler = this.definition.pageChange;
    if (handler && this.#context) {
      try {
        await handler(path, this.#context);
        return;
      } catch (error) {
        this.host.reportError(error, this.id);
      }
    }
    await this.renew('route');
  }

  /**
   * @summary The part of a start after the dependency check: processors, `init`, features, control.
   * @param {string} [reason] The lifecycle reason of `INITIALIZING`.
   * @returns {Promise<void>} Resolves when the attempt is over.
   */
  async #initialize(reason?: string): Promise<void> {
    this.#transition(UNIT_STATUS.INITIALIZING, reason ? { reason } : undefined);
    this.#abort = new AbortController();
    const context = this.#createContext(this.#abort.signal);
    this.#context = context;
    try {
      if (!this.#initialized) {
        const persisted = await this.host.persistence?.load(this.id);
        if (persisted) this.state.restore(persisted);
      }
      for (const def of this.definition.processors ?? []) {
        const runner = new ProcessorRunner(def, this.host.processors);
        this.#processors.set(def.id, runner);
        await runner.start();
      }
      const disposer = await this.definition.init?.(context);
      if (typeof disposer === 'function') this.#disposers.push(disposer);
      for (const feature of this.features) await feature.start();
      this.#control = this.definition.control(context);
      this.#initialized = true;
      this.#stopAutosave = this.#autosave();
      this.#settle();
    } catch (error) {
      await this.#teardown();
      this.#transition(UNIT_STATUS.FAILED, { reason: describeError(error) });
      this.host.reportError(error, this.id);
    }
    // A feature that starts (or fails) after its parent is running changes the parent's status.
    this.parent?.refresh();
  }

  /**
   * @summary Fails the unit at runtime (from `ctx.fail`).
   * @description Ignored unless the unit is running or suspended. Tears it
   * down, moves it to `FAILED`, reports the error, and lets the parent
   * re-derive its status.
   * @param {unknown} error What went wrong.
   * @returns {Promise<void>} Resolves after teardown.
   */
  async fail(error: unknown): Promise<void> {
    if (!this.running && this.status !== UNIT_STATUS.SUSPENDED) return;
    await this.#teardown();
    this.#transition(UNIT_STATUS.FAILED, { reason: describeError(error) });
    this.host.reportError(error, this.id);
    this.parent?.refresh();
  }

  /**
   * @summary Stops a running feature because its parent stopped.
   * @param {string} reason The lifecycle reason.
   * @returns {Promise<void>} Resolves after teardown.
   */
  async halt(reason: string): Promise<void> {
    if (!this.running && this.status !== UNIT_STATUS.SUSPENDED) return;
    await this.#teardown();
    this.#transition(UNIT_STATUS.FAILED, { reason });
  }

  /**
   * @summary Moves between `READY` and `BUSY`. Ignored in other statuses.
   * @param {boolean} isBusy `true` for `BUSY`.
   */
  busy(isBusy: boolean): void {
    if (isBusy && this.status === UNIT_STATUS.READY) this.#transition(UNIT_STATUS.BUSY);
    else if (!isBusy && this.status === UNIT_STATUS.BUSY) this.#settle(true);
  }

  /**
   * @summary Suspends the unit and its running features.
   * @description A throwing `suspend` hook is reported, and the unit is suspended anyway.
   * @param {string} reason The lifecycle reason.
   * @param {boolean} [byDependency=false] `true` when the kernel suspends it because a dependency stopped.
   * @returns {Promise<void>} Resolves once suspended.
   */
  async suspend(reason: string, byDependency = false): Promise<void> {
    if (!this.running) return;
    for (const feature of this.features) await feature.suspend(reason, byDependency);
    try {
      await this.definition.suspend?.(this.#context!);
    } catch (error) {
      this.host.reportError(error, this.id);
    }
    this.#suspendedForDependencies = byDependency;
    this.#transition(UNIT_STATUS.SUSPENDED, { reason });
  }

  /**
   * @summary Resumes a suspended unit and its suspended features.
   * @description A throwing `resume` hook fails the unit.
   * @returns {Promise<void>} Resolves once resumed (or failed).
   */
  async resume(): Promise<void> {
    if (this.status !== UNIT_STATUS.SUSPENDED) return;
    try {
      await this.definition.resume?.(this.#context!);
    } catch (error) {
      await this.fail(error);
      return;
    }
    this.#suspendedForDependencies = false;
    for (const feature of this.features) await feature.resume();
    this.#settle(true);
  }

  /** @summary Re-derives `READY` or `DEGRADED` after a feature changed. Ignored unless running. */
  refresh(): void {
    if (this.running) this.#settle();
  }

  /**
   * @summary Destroys the unit and its features, runs disposers, and saves persisted state.
   * @description A throwing disposer or `save` is reported; destruction always completes.
   * @returns {Promise<void>} Resolves once `DESTROYED`.
   */
  async destroy(): Promise<void> {
    if (this.status === UNIT_STATUS.DESTROYING || this.status === UNIT_STATUS.DESTROYED) return;
    this.#transition(UNIT_STATUS.DESTROYING);
    for (const feature of [...this.features].reverse()) await feature.destroy();
    await this.#teardown();
    await this.#save();
    this.#transition(UNIT_STATUS.DESTROYED);
  }

  /**
   * @summary Saves the persisted keys, when the unit has started one time. A failed save is reported.
   * @internal
   */
  async #save(): Promise<void> {
    if (!this.#initialized || !this.host.persistence) return;
    try {
      await this.host.persistence.save(this.id, this.state.persist());
    } catch (error) {
      this.host.reportError(error, this.id);
    }
  }

  /**
   * @summary Moves to `READY` or `DEGRADED` from the current running or suspended status.
   * @param {boolean} [leaveBusy=false] `true` to leave `BUSY` even when no feature is off.
   * @internal
   */
  #settle(leaveBusy = false): void {
    // A feature that is off on purpose does not degrade its parent (ARCHITECTURE §24.1).
    const off = this.features
      .filter((f) => !f.running && f.status !== UNIT_STATUS.DISABLED)
      .map((f) => f.definition.id);
    const status = this.status;
    if (status === UNIT_STATUS.BUSY && off.length === 0 && !leaveBusy) return;
    const target: TUnitStatus = off.length > 0 ? UNIT_STATUS.DEGRADED : UNIT_STATUS.READY;
    const reason = off.length > 0 ? `Features not running: ${off.join(', ')}.` : null;
    if (status === target) {
      this.lifecycle.describe({ reason, offFeatures: off });
      this.host.changed(this, false);
    } else {
      this.#transition(target, { reason, offFeatures: off });
    }
  }

  /**
   * @summary Saves the persisted keys after each change of them, so a tab that closes without `destroy` keeps them.
   * @description Changes in one task make one save, and saves run one after
   * the other. A failed save is reported. The returned disposer saves a
   * waiting change, then stops.
   * @returns {() => (Promise<void> | undefined)} Stops saving; returns a promise only while a save runs.
   * @internal
   */
  #autosave(): () => Promise<void> | undefined {
    const persistence = this.host.persistence;
    const keys = Object.entries(this.definition.state.policy ?? {}).filter(
      ([, exposure]) => (exposure as { persisted?: boolean } | undefined)?.persisted === true,
    );
    if (!persistence || keys.length === 0) return () => undefined;
    let last = persistedText(this.state.persist().data);
    let cancel: (() => void) | null = null;
    let chain: Promise<void> = Promise.resolve();
    let saving = 0;
    const save = () => {
      cancel = null;
      const persisted = this.state.persist();
      const text = persistedText(persisted.data);
      if (text === last) return;
      last = text;
      saving++;
      chain = chain
        .then(() => persistence.save(this.id, persisted))
        .catch((error: unknown) => this.host.reportError(error, this.id))
        .finally(() => void saving--);
    };
    const stop = this.state.view.subscribe(() => {
      cancel ??= after(0, save);
    });
    return () => {
      stop();
      if (cancel !== null) {
        cancel();
        save();
      }
      // Wait only when a save runs: a teardown without one stays synchronous.
      return saving > 0 ? chain : undefined;
    };
  }

  /**
   * @summary Halts features, runs disposers, stops processors and aborts the signal, in that order.
   * @internal
   */
  async #teardown(): Promise<void> {
    const saving = this.#stopAutosave?.();
    this.#stopAutosave = null;
    if (saving) await saving;
    for (const feature of [...this.features].reverse()) {
      await feature.halt(`Parent ${this.id} stopped.`);
    }
    for (const disposer of this.#disposers.reverse()) {
      try {
        await disposer();
      } catch (error) {
        this.host.reportError(error, this.id);
      }
    }
    this.#disposers = [];
    for (const runner of [...this.#processors.values()].reverse()) {
      try {
        await runner.stop();
      } catch (error) {
        this.host.reportError(error, this.id);
      }
    }
    this.#processors = new Map();
    this.#abort?.abort();
    this.#abort = null;
    this.#control = undefined;
    this.#context = null;
    this.#suspendedForDependencies = false;
  }

  /**
   * @summary Transitions the lifecycle and asks the kernel to reconcile.
   * @internal
   */
  #transition(
    to: TUnitStatus,
    details?: { reason?: string | null; offFeatures?: readonly string[] },
  ) {
    this.lifecycle.transition(to, details);
    this.host.changed(this, true);
  }

  /**
   * @summary Builds the {@linkcode IUnitContext} for one start.
   * @internal
   */
  #createContext(signal: AbortSignal): IUnitContext<object> {
    const targets = this.#targets;
    /**
     * @throws {UnitContextError} When `target` is not a declared dependency of the unit.
     */
    const assertDeclared = (target: string): string => {
      const resolved = targets.get(target);
      if (resolved === undefined) {
        throw new UnitContextError(`[${this.id}] "${target}" is not a declared dependency.`);
      }
      return resolved;
    };
    return {
      id: this.id,
      state: this.state,
      signal,
      port: this.host.port(this),
      dependency: <C extends IControlInterface>(target: string) =>
        this.host.runtime(assertDeclared(target))?.control as C | undefined,
      watch: <C extends IControlInterface>(
        target: string,
        listener: (control: C | undefined) => void,
      ) => {
        const resolved = assertDeclared(target);
        let first = true;
        let last: IControlInterface | undefined;
        const check = () => {
          if (signal.aborted) return;
          const control = this.host.runtime(resolved)?.control;
          if (!first && control === last) return;
          first = false;
          last = control;
          try {
            listener(control as C | undefined);
          } catch (error) {
            this.host.reportError(error, this.id);
          }
        };
        const unsubscribe = this.host.statuses.subscribe(check);
        const stop = () => {
          unsubscribe();
          signal.removeEventListener(DOM_EVENT.ABORT, stop);
        };
        signal.addEventListener(DOM_EVENT.ABORT, stop, { once: true });
        check();
        return stop;
      },
      report: (error) => this.host.reportError(error, this.id),
      now: () => this.host.now(),
      ids: () => this.host.ids(),
      random: () => this.host.random(),
      sibling: <C extends IControlInterface>(featureId: string) => {
        if (!this.parent) throw new UnitContextError(`[${this.id}] Only features have siblings.`);
        const sibling = this.parent.features.find((f) => f.definition.id === featureId);
        if (!sibling || sibling === this) {
          throw new UnitContextError(`[${this.id}] "${featureId}" is not a sibling feature.`);
        }
        return sibling.control as C | undefined;
      },
      busy: (isBusy) => this.busy(isBusy),
      fail: (error) => void this.fail(error),
      statuses: this.host.statuses,
      processor: <In, Out>(processorId: string) => {
        const runner = this.#processors.get(processorId);
        if (!runner) throw new UnitContextError(`[${this.id}] No processor "${processorId}".`);
        return runner as unknown as ProcessorRunner<In, Out>;
      },
    };
  }
}

/**
 * @summary A text form of persisted data, to tell if it changed.
 * @description Maps, sets and dates become arrays and strings, which `JSON.stringify` cannot show.
 * @param {unknown} data The persisted keys.
 * @returns {string} The text.
 * @internal
 */
function persistedText(data: unknown): string {
  return JSON.stringify(data, (_key, value: unknown) =>
    value instanceof Map
      ? { map: [...value.entries()] }
      : value instanceof Set
        ? { set: [...value.values()] }
        : value,
  );
}

/**
 * @summary The default router: delivers in the same realm, straight to the kernel.
 *
 * @description
 * Requests go to {@linkcode Kernel.deliver}, broadcasts to
 * {@linkcode Kernel.broadcast}. No queueing, priorities or retries: the
 * Queue (M3) adds those.
 *
 * @example
 * Example 1: Wrapping it
 * ```ts
 * const kernel = new Kernel(subsystems, { router: (k) => withLogging(directRouter(k)) });
 * ```
 *
 * @example
 * Example 2: It is the default
 * ```ts
 * new Kernel(subsystems); // same as { router: directRouter }
 * ```
 *
 * @param {Kernel} kernel The kernel to deliver to.
 * @returns {IPacketRouter} The router.
 *
 * @public
 */
export function directRouter(kernel: Kernel): IPacketRouter {
  return {
    route: (envelope) =>
      envelope.metadata.target === null ? kernel.broadcast(envelope) : kernel.deliver(envelope),
  };
}
