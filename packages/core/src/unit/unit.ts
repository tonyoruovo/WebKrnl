/**
 * @fileoverview
 * @summary Unit and subsystem definitions: what a unit declares, and what the kernel gives it.
 * @description
 * Implements docs/ARCHITECTURE.md §3. Subsystems and features share one
 * shape, the unit. A subsystem additionally has a scope, a kind and a packet
 * port. Definitions are plain data plus functions; the kernel creates the
 * state cell, the context and the port, and runs the lifecycle.
 *
 * ```text
 *   ISubsystemDefinition = IUnitDefinition + scope + kind + subscribes + receive
 *   IUnitDefinition      = id, requires, state, init, suspend, resume,
 *                         processors, features, control
 *   IUnitContext         = what init / control / receive get from the kernel
 *   ```
 *
 * @example
 * A subsystem with a command, a view and an optional dependency
 * ```ts
 * import { defineSubsystem } from '@webkrnl/core';
 *
 * export const consent = defineSubsystem({
 *   id: 'consent',
 *   scope: 'window',
 *   kind: 'featurized',
 *   requires: [{ target: 'storage', kind: 'optional' }],
 *   state: {
 *     initial: { granted: [] as string[] },
 *     policy: { granted: { readable: true, persisted: true } },
 *   },
 *   control: (ctx) => ({
 *     commands: {
 *       grant: (purpose: string) => ctx.state.update((s) => void s.granted.push(purpose)),
 *     },
 *     views: { state: ctx.state.readable },
 *   }),
 * });
 * ```
 *
 * @example
 * A feature that can fail without failing its subsystem
 * ```ts
 * import { defineUnit } from '@webkrnl/core';
 *
 * export const idb = defineUnit({
 *   id: 'idb',
 *   state: { initial: {} },
 *   init: async () => {
 *     const db = await openDatabase();
 *     return () => db.close();
 *   },
 *   control: () => ({ commands: {}, views: {} }),
 * });
 * ```
 *
 * @author MathAid
 */

import type { IControlInterface } from '../shared/kernel/kernel.types';
import { createStore } from '../state';
import type { IView, TPolicyShape } from '../state/state.types';

import { UNIT_STATUS } from './unit.const';
import { DependencyCycleError, IllegalTransitionError, UnitDefinitionError } from './unit.error';
import { canTransition, isRequired } from './unit.schema';
import type {
  IDependencyNode,
  ILifecycleSnapshot,
  IUnitDefinition,
  TDefinedUnit,
  TUnitDraft,
  TUnitStatus,
} from './unit.types';

/**
 * @summary Declares a feature (or any unit) with full type inference.
 *
 * @description
 * Returns `definition` unchanged. Its only job is to infer the types, so that
 * `ctx.state` and the returned control interface are typed without
 * annotations: `S` from `state.initial`, `C` from `control`, the readable keys
 * from `state.policy` (ARCHITECTURE §24.3), and the literal `id` and
 * `features`, which give the kernel the ids of the known units.
 *
 * @example
 * Example 1: An inferred state type
 * ```ts
 * const cache = defineUnit({
 *   id: 'cache',
 *   state: { initial: { hits: 0 } },
 *   control: (ctx) => ({
 *     commands: { hit: () => ctx.state.update((s) => void s.hits++) }, // s.hits is a number
 *     views: {},
 *   }),
 * });
 * ```
 *
 * @example
 * Example 2: Listing it as a feature
 * ```ts
 * defineSubsystem({ id: 'storage', scope: 'tab', kind: 'featurized', state: { initial: {} }, features: [cache], control: () => NO_CONTROL });
 * ```
 *
 * @example
 * Example 3: A readable key is never optional in the view
 * ```ts
 * const poller = defineUnit({
 *   id: 'poller',
 *   state: { initial: { ticks: 0, timer: 0 }, policy: { ticks: { readable: true } } },
 *   control: (ctx) => createControlInterface(ctx),
 * });
 * // ReturnType<typeof poller.control>['views']['state'] is IView<{ ticks: number }>
 * ```
 *
 * @template S The state shape, inferred from `state.initial`.
 * @template C The control interface, inferred from `control`.
 * @template TId The literal id, inferred from `id`.
 * @template TPolicy The policy, inferred from `state.policy`. The readable keys come from it.
 * @template TFeatures The features, inferred from `features`.
 * @param {TUnitDraft<S, C, TId, TPolicy, TFeatures>} definition The definition.
 * @returns {TDefinedUnit<S, C, TId, TPolicy, TFeatures>} The same definition, with the inferred types.
 *
 * @public
 */
export function defineUnit<
  S extends object,
  C extends IControlInterface,
  const TId extends string = string,
  const TPolicy extends TPolicyShape<S> = Record<never, never>,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const TFeatures extends readonly IUnitDefinition<any, any>[] = readonly [],
>(
  definition: TUnitDraft<S, C, TId, TPolicy, TFeatures>,
): TDefinedUnit<S, C, TId, TPolicy, TFeatures> {
  return definition as TDefinedUnit<S, C, TId, TPolicy, TFeatures>;
}

/**
 * @summary One unit's lifecycle state machine.
 *
 * @description
 * Holds the unit's current {@linkcode ILifecycleSnapshot} in a store and
 * exposes it as a {@linkcode IView}. `transition` moves to a new status and
 * rejects forbidden moves with {@linkcode IllegalTransitionError}; `describe`
 * and `wait` update the snapshot's details without changing the status.
 *
 * The kernel creates one per unit and is the only caller of its mutating
 * methods. Applications read it through `kernel.unit(id).lifecycle`.
 *
 * @example
 * Example 1: Driving a lifecycle by hand, as the kernel does
 * ```ts
 * const lifecycle = new Lifecycle('storage');
 * lifecycle.transition('INITIALIZING');
 * lifecycle.transition('READY');
 * lifecycle.view.getSnapshot().status; // 'READY'
 * ```
 *
 * @example
 * Example 2: Recording what a unit waits for
 * ```ts
 * const lifecycle = new Lifecycle('auth');
 * lifecycle.wait(['storage']);
 * lifecycle.view.getSnapshot(); // { status: 'UNINITIALIZED', waitingFor: ['storage'], ... }
 * ```
 *
 * @internal Applications read lifecycles; only the kernel drives them.
 * @see {@linkcode TRANSITIONS}
 */
export class Lifecycle {
  readonly #store = createStore<ILifecycleSnapshot>({
    status: UNIT_STATUS.UNINITIALIZED,
    reason: null,
    waitingFor: [],
    offFeatures: [],
  });

  /**
   * @param {string} unitId The unit's full id, used in error messages.
   */
  constructor(readonly unitId: string) {}

  /**
   * @summary The observable lifecycle snapshot.
   * @returns {IView<ILifecycleSnapshot>} The view.
   */
  get view(): IView<ILifecycleSnapshot> {
    return this.#store.view;
  }

  /**
   * @summary The current status.
   * @returns {TUnitStatus} The status in the current snapshot.
   */
  get status(): TUnitStatus {
    return this.#store.view.getSnapshot().status;
  }

  /**
   * @summary Moves to a new status.
   * @description Clears `waitingFor`, and sets `reason` and `offFeatures` from `details`.
   * @param {TUnitStatus} to The new status.
   * @param {object} [details] The reason and the off features for the new snapshot.
   * @throws {IllegalTransitionError} When {@linkcode TRANSITIONS} does not allow the move.
   */
  transition(
    to: TUnitStatus,
    details: { reason?: string | null; offFeatures?: readonly string[] } = {},
  ): void {
    const from = this.status;
    if (!canTransition(from, to)) throw new IllegalTransitionError(this.unitId, from, to);
    this.#store.set({
      status: to,
      reason: details.reason ?? null,
      waitingFor: [],
      offFeatures: details.offFeatures ?? [],
    });
  }

  /**
   * @summary Updates the reason and the off features without changing status.
   * @description For example, when another feature fails while the unit is
   * already `DEGRADED`. Fields left out of `details` keep their values.
   * @param {object} details The new reason and off features.
   */
  describe(details: { reason?: string | null; offFeatures?: readonly string[] }): void {
    const current = this.#store.view.getSnapshot();
    this.#store.set({
      ...current,
      reason: details.reason ?? current.reason,
      offFeatures: details.offFeatures ?? current.offFeatures,
    });
  }

  /**
   * @summary Records the dependencies the unit is waiting for, without changing status.
   * @param {readonly string[]} waitingFor The unmet required dependencies.
   */
  wait(waitingFor: readonly string[]): void {
    const current = this.#store.view.getSnapshot();
    this.#store.set({ ...current, waitingFor: [...waitingFor] });
  }
}

/**
 * @summary The dependency graph of every registered unit.
 *
 * @description
 * Built from {@linkcode IDependencyNode}s, it answers three questions: whether
 * required dependencies form a cycle (`validate`), which required targets are
 * not registered at all (`missing`), and in which order units should boot
 * (`order`): dependencies first, then registration order. Duplicate ids are
 * rejected when it is built.
 *
 * The kernel builds one from every subsystem and feature when it is
 * constructed. Use it directly to check a configuration in tooling or tests.
 *
 * @example
 * Example 1: Ordering a boot
 * ```ts
 * const graph = new DependencyGraph([
 *   { id: 'storage', requires: [] },
 *   { id: 'auth', requires: [{ target: 'storage' }] },
 * ]);
 * graph.validate();
 * graph.order(); // ['storage', 'auth']
 * ```
 *
 * @example
 * Example 2: Finding dependencies that are not installed
 * ```ts
 * const graph = new DependencyGraph([{ id: 'analytics', requires: [{ target: 'consent' }] }]);
 * graph.missing('analytics'); // ['consent']: analytics will never start
 * ```
 *
 * @public
 */
export class DependencyGraph {
  readonly #nodes = new Map<string, IDependencyNode>();

  /**
   * @summary Builds the graph from all units.
   * @param {Iterable<IDependencyNode>} nodes Every unit, in registration order.
   * @throws {UnitDefinitionError} When two nodes share an id.
   */
  constructor(nodes: Iterable<IDependencyNode>) {
    for (const node of nodes) {
      if (this.#nodes.has(node.id))
        throw new UnitDefinitionError(`Unit "${node.id}" is registered twice.`);
      this.#nodes.set(node.id, node);
    }
  }

  /**
   * @summary Tells whether a unit with this id is registered.
   * @param {string} id The unit's full id.
   * @returns {boolean} `true` when registered.
   */
  has(id: string): boolean {
    return this.#nodes.has(id);
  }

  /**
   * @summary Lists the required targets of `id` that are not registered.
   * @description A unit with missing required targets can never start.
   * @param {string} id The unit's full id.
   * @returns {string[]} The missing targets. Empty for an unknown id.
   */
  missing(id: string): string[] {
    return (this.#nodes.get(id)?.requires ?? [])
      .filter((d) => isRequired(d) && !this.#nodes.has(d.target))
      .map((d) => d.target);
  }

  /**
   * @summary Rejects cycles of required dependencies.
   * @description Depth-first search over required edges between registered units.
   * @throws {DependencyCycleError} With the ids along the first cycle found.
   */
  validate(): void {
    const state = new Map<string, 'visiting' | 'done'>();
    const stack: string[] = [];

    /**
     * @throws {DependencyCycleError} When required dependencies form a cycle.
     */
    const visit = (id: string): void => {
      state.set(id, 'visiting');
      stack.push(id);
      for (const dependency of this.#nodes.get(id)!.requires) {
        if (!isRequired(dependency) || !this.#nodes.has(dependency.target)) continue;
        const target = dependency.target;
        // Reaching a node still on the stack closes a cycle.
        if (state.get(target) === 'visiting') {
          throw new DependencyCycleError([...stack.slice(stack.indexOf(target)), target]);
        }
        if (!state.has(target)) visit(target);
      }
      stack.pop();
      state.set(id, 'done');
    };

    for (const id of this.#nodes.keys()) if (!state.has(id)) visit(id);
  }

  /**
   * @summary Returns a deterministic boot order: dependencies first, then registration order.
   * @description Honours optional dependencies too, unless they would form a
   * cycle, in which case only required dependencies decide the order.
   * @returns {string[]} Every registered id.
   * @throws {DependencyCycleError} When required dependencies form a cycle.
   */
  order(): string[] {
    this.validate();
    return this.#topologicalOrder(true) ?? this.#topologicalOrder(false)!;
  }

  /**
   * @summary Kahn's algorithm, always picking the earliest-registered node whose dependencies are placed.
   * @param {boolean} withOptional Whether optional edges count.
   * @returns {string[] | null} The order, or `null` when the edges form a cycle.
   * @internal
   */
  #topologicalOrder(withOptional: boolean): string[] | null {
    const ids = [...this.#nodes.keys()];
    const pending = new Map<string, Set<string>>();
    for (const id of ids) {
      const deps = this.#nodes
        .get(id)!
        .requires.filter((d) => (withOptional || isRequired(d)) && this.#nodes.has(d.target))
        .map((d) => d.target);
      pending.set(id, new Set(deps));
    }

    const order: string[] = [];
    while (order.length < ids.length) {
      const next = ids.find((id) => !order.includes(id) && pending.get(id)!.size === 0);
      if (next === undefined) return null;
      order.push(next);
      for (const deps of pending.values()) deps.delete(next);
    }
    return order;
  }
}

/**
 * @summary Buffers writes for a dependency that is not ready yet (ARCHITECTURE §7.2).
 *
 * @description
 * Before `bind`, `write` keeps items in a buffer of `capacity` items; on
 * overflow the oldest item is dropped, counted in `dropped`, and reported to
 * `onDrop`. `bind` drains the buffer into the sink in order, then passes
 * writes straight through. `unbind` goes back to buffering, for example when
 * the dependency leaves `READY`.
 *
 * Centralized subsystems start before the subsystems they write to. This one
 * mechanism covers the Logger's ring buffer, the Queue's dead letters and
 * Global State restoration.
 *
 * @example
 * Example 1: Logging before Storage is ready
 * ```ts
 * const logs = new LateBinding<string>({ capacity: 500 });
 * logs.write('boot'); // buffered: storage is not ready
 * await logs.bind((line) => storage.append(line)); // drains 'boot', then writes go straight through
 * ```
 *
 * @example
 * Example 2: Recording overflow as a fingerprint
 * ```ts
 * const deadLetters = new LateBinding<PacketEnvelope>({
 *   capacity: 100,
 *   onDrop: (_dropped, total) => logger.warn(`dead letters dropped: ${total}`),
 * });
 * ```
 *
 * @template T The item type.
 * @public
 */
export class LateBinding<T> {
  readonly #buffer: T[] = [];
  #sink: ((item: T) => void | Promise<void>) | null = null;
  #draining = false;
  #dropped = 0;

  /**
   * @summary Creates an unbound buffer.
   * @param {object} options `capacity` (at least 1) and an optional `onDrop` callback.
   * @throws {RangeError} When `capacity` is below 1.
   */
  constructor(
    private readonly options: {
      readonly capacity: number;
      /** Called for each dropped item, with the running total. */
      readonly onDrop?: (item: T, totalDropped: number) => void;
    },
  ) {
    if (options.capacity < 1) throw new RangeError('LateBinding capacity must be at least 1.');
  }

  /**
   * @summary How many items wait in the buffer.
   * @returns {number} The count.
   */
  get buffered(): number {
    return this.#buffer.length;
  }

  /**
   * @summary How many items were dropped on overflow.
   * @returns {number} The running total.
   */
  get dropped(): number {
    return this.#dropped;
  }

  /**
   * @summary Tells whether writes pass straight to the sink.
   * @returns {boolean} `true` when bound and not draining.
   */
  get bound(): boolean {
    return this.#sink !== null && !this.#draining;
  }

  /**
   * @summary Writes an item: to the sink when bound, otherwise to the buffer.
   * @param {T} item The item.
   * @returns {void | Promise<void>} The sink's result when bound.
   */
  write(item: T): void | Promise<void> {
    if (this.bound) return this.#sink!(item);
    this.#buffer.push(item);
    if (this.#buffer.length > this.options.capacity) {
      const dropped = this.#buffer.shift()!;
      this.#dropped += 1;
      this.options.onDrop?.(dropped, this.#dropped);
    }
  }

  /**
   * @summary Binds the sink and drains the buffer in order.
   * @description Writes that arrive while draining are queued behind the
   * buffered ones. If the sink fails, the failed item stays at the front of
   * the buffer, the binding is undone, and the error is rethrown.
   * @param {(item: T) => void | Promise<void>} sink Receives each item.
   * @returns {Promise<void>} Resolves once the buffer is drained.
   * @throws {unknown} The error of a call in this function, passed on.
   */
  async bind(sink: (item: T) => void | Promise<void>): Promise<void> {
    this.#sink = sink;
    this.#draining = true;
    try {
      while (this.#buffer.length > 0) {
        await sink(this.#buffer[0]);
        this.#buffer.shift();
      }
    } catch (error) {
      this.#sink = null;
      throw error;
    } finally {
      this.#draining = false;
    }
  }

  /** @summary Goes back to buffering, for example when the target leaves `READY`. */
  unbind(): void {
    this.#sink = null;
  }

  /**
   * @summary Drops the buffered items, for example the data of a user who signed out (ARCHITECTURE §5.1).
   * @example
   * On sign-out
   * ```ts
   * binding.clear();
   * ```
   * @returns {number} The number of items dropped.
   */
  clear(): number {
    return this.#buffer.splice(0).length;
  }
}
