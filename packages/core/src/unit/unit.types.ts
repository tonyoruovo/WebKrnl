import type { IProcessorDef } from '../processor/processor.types';
import type { IControlInterface, IUnitContext } from '../shared/kernel/kernel.types';
import type { IStateDefinition } from '../state/state.types';

import type {
  DEPENDENCY_KINDS,
  RUNNING_STATUSES,
  SIGN_OUT_REASONS,
  UNIT_STATUSES,
} from './unit.const';

/**
 * @summary Why a unit must wipe the data of the user.
 * @public
 */
export type TSignOutReason = (typeof SIGN_OUT_REASONS)[number];
export type TDependencyKind = (typeof DEPENDENCY_KINDS)[number];

/**
 * @summary A unit's lifecycle status.
 * @description
 * - `UNINITIALIZED`: not started yet, possibly waiting for dependencies.
 * - `INITIALIZING`: running `init`, its features and its processors.
 * - `READY` / `BUSY`: running; `BUSY` while the unit reports heavy work.
 * - `DEGRADED`: running, with some features off.
 * - `SUSPENDED`: paused (page hidden, bfcache, or a dependency stopped); state kept.
 * - `FAILED`: could not start, or failed while running. Can be restarted.
 * - `DESTROYING` / `DESTROYED`: torn down. `DESTROYED` is final.
 *
 * @public
 */
export type TUnitStatus = (typeof UNIT_STATUSES)[number];

/**
 * @summary The "off" switch returned by an initializer (ARCHITECTURE §3.2).
 * @description The kernel runs a unit's disposers in reverse order during
 * teardown: when the unit fails, is destroyed, or its parent stops.
 *
 * @example
 * Returning a disposer from `init`
 * ```ts
 * init: () => {
 *   const timer = setInterval(poll, 30_000);
 *   return () => clearInterval(timer);
 * },
 * ```
 *
 * @public
 */
export type TDisposer = () => void | Promise<void>;

/**
 * @summary A unit's lifecycle at one moment, as published through its view.
 *
 * @description
 * Holds the `status`, the `reason` for it (an error message, a suspension
 * cause, or `null`), the dependencies the unit is `waitingFor` while it cannot
 * start, and the `offFeatures` that are not running while it is `DEGRADED`.
 *
 * Applications use it to explain the platform's state to users (offline
 * banners, degraded-mode notices) and to debug boot problems.
 *
 * @example
 * Example 1: A unit waiting for a dependency
 * ```ts
 * // { status: 'UNINITIALIZED', reason: null, waitingFor: ['consent'], offFeatures: [] }
 * ```
 *
 * @example
 * Example 2: A degraded unit
 * ```ts
 * // { status: 'DEGRADED', reason: 'Features not running: idb.', waitingFor: [], offFeatures: ['idb'] }
 * ```
 *
 * @public
 * @see `Lifecycle`
 */
export interface ILifecycleSnapshot {
  /**
   * @summary The current status of the unit.
   */
  readonly status: TUnitStatus;
  /**
   * @summary Why the unit has this status, or `null`.
   * @description For `FAILED`, it is the error message. For `SUSPENDED`, it is
   * the cause of the suspension, for example `Waiting for storage.`
   */
  readonly reason: string | null;
  /**
   * @summary The unmet required dependencies, while the unit waits to start (ARCHITECTURE §7.1).
   * @description The list is empty when the unit does not wait.
   */
  readonly waitingFor: readonly string[];
  /**
   * @summary The ids of the features that do not run, while the unit is `DEGRADED`.
   */
  readonly offFeatures: readonly string[];
}
/**
 * @summary A dependency on a subsystem (`id`) or a feature (`id/feature`).
 *
 * @description
 * `target` names the unit depended on. `kind` is `required` (the default: the
 * unit stays off without it) or `optional` (the unit runs without it, with
 * reduced behaviour). `when` is the status the target must reach: `READY` (the
 * default, which also accepts `BUSY` and `DEGRADED`) or `INITIALIZING`.
 *
 * Units list their dependencies in `requires`. The kernel starts a unit only
 * once its required dependencies are met, and lets it read them through
 * `ctx.dependency(target)`.
 *
 * @example
 * Example 1: A required subsystem
 * ```ts
 * const dependency: IDependency = { target: 'storage' };
 * ```
 *
 * @example
 * Example 2: An optional feature of another subsystem
 * ```ts
 * const dependency: IDependency = { target: 'network/interceptor', kind: 'optional' };
 * ```
 *
 * @public
 */
export interface IDependency {
  /**
   * @summary The id of the unit that is needed: `subsystem` or `subsystem/feature`.
   */
  readonly target: string;
  /**
   * @summary How much the unit needs the target.
   * @description With `required`, the unit stays off without the target. With
   * `optional`, the unit runs with less behavior. The default is `required`.
   */
  readonly kind?: TDependencyKind;
  /**
   * @summary The status that the target must have.
   * @description The default is `READY`. Use `INITIALIZING` for a unit that
   * must start while its target starts.
   */
  readonly when?: Extract<TUnitStatus, 'READY' | 'INITIALIZING'>;
}

/**
 * @summary A unit as the dependency graph sees it: an id and its dependencies.
 *
 * @example
 * Example 1: A subsystem node
 * ```ts
 * const node: IDependencyNode = { id: 'auth', requires: [{ target: 'storage' }] };
 * ```
 *
 * @example
 * Example 2: A feature node, with the implicit parent edge the kernel adds
 * ```ts
 * const node: IDependencyNode = {
 *   id: 'storage/idb',
 *   requires: [{ target: 'storage', when: 'INITIALIZING' }],
 * };
 * ```
 *
 * @public
 */
export interface IDependencyNode {
  /**
   * @summary The full id of the unit.
   */
  readonly id: string;
  /**
   * @summary The dependencies of the unit.
   */
  readonly requires: readonly IDependency[];
}

/**
 * @summary A unit: a subsystem or a feature.
 *
 * @description
 * Declares a unit's `id`, its dependencies (`requires`), its `state`, its
 * lifecycle hooks (`init` with its {@linkcode TDisposer}, `suspend`,
 * `resume`), its `processors` and its `features`, and `control`, which
 * builds its {@linkcode IControlInterface} once `init` succeeds.
 *
 * Features are written as unit definitions (usually with
 * {@linkcode defineUnit}) and listed in a subsystem's `features`. Startup
 * order is processors, `init`, features, then `control`; a throw anywhere
 * fails the unit.
 *
 * @example
 * Example 1: A feature with a disposer
 * ```ts
 * const poller: IUnitDefinition = {
 *   id: 'poller',
 *   state: { initial: {} },
 *   init: () => {
 *     const timer = setInterval(poll, 60_000);
 *     return () => clearInterval(timer);
 *   },
 *   control: () => NO_CONTROL,
 * };
 * ```
 *
 * @example
 * Example 2: Pausing work while suspended
 * ```ts
 * const poller: IUnitDefinition = {
 *   id: 'poller',
 *   state: { initial: {} },
 *   suspend: () => pausePolling(),
 *   resume: () => resumePolling(),
 *   control: () => NO_CONTROL,
 * };
 * ```
 *
 * @template S The state shape.
 * @template C The control interface type.
 * @public
 */
export interface IUnitDefinition<
  S extends object = object,
  C extends IControlInterface = IControlInterface,
> {
  /**
   * @summary The stable id of the unit.
   * @description A subsystem id is unique in the kernel. A feature id is
   * unique in its parent. An id must not be empty and must not contain `/`.
   */
  readonly id: string;
  /**
   * @summary The units that this unit needs (ARCHITECTURE §7).
   * @description A unit with an unmet required dependency stays
   * `UNINITIALIZED` and starts when the dependency runs. Optional dependencies
   * only set the boot order and give access through `ctx.dependency` and `ctx.watch`.
   */
  readonly requires?: readonly IDependency[];
  /**
   * @summary The initial state, its exposure policy and its schema version (ARCHITECTURE §5).
   */
  readonly state: IStateDefinition<S>;
  /**
   * @summary Turns the unit on.
   * @description The kernel calls it after the processors start and before
   * the features start. It can return a {@linkcode TDisposer}, which the kernel
   * calls at teardown. If it throws, the unit goes to `FAILED`.
   * @example
   * Starting a timer and stopping it at teardown
   * ```ts
   * init: () => {
   *   const timer = setInterval(poll, 60_000);
   *   return () => clearInterval(timer);
   * },
   * ```
   * @param {IUnitContext<S>} ctx The context of the unit.
   * @returns {TDisposer | void | Promise<TDisposer | void>} The disposer, if the unit has one.
   */
  init?(ctx: IUnitContext<S>): TDisposer | void | Promise<TDisposer | void>;
  /**
   * @summary Pauses the work of the unit (ARCHITECTURE §4).
   * @description The kernel calls it when the page is hidden or cached, when a
   * dependency stops, or when an application calls `kernel.unit(id).suspend()`.
   * @example
   * Pausing a poller
   * ```ts
   * suspend: () => pausePolling(),
   * ```
   * @param {IUnitContext<S>} ctx The context of the unit.
   * @returns {void | Promise<void>} Resolves when the work is paused.
   */
  suspend?(ctx: IUnitContext<S>): void | Promise<void>;
  /**
   * @summary Handles a change of the path, instead of a restart (Page scope only, ARCHITECTURE §22.1).
   * @description Without it, a Page-scope unit restarts as a new page when the
   * path changes. Give it when the unit does not depend on the path, so a
   * restart costs more than it gives. If it throws, the error is reported and
   * the unit restarts.
   * @example
   * Keeping a theme across pages
   * ```ts
   * pageChange: () => {},
   * ```
   * @param {string} path The new path.
   * @param {IUnitContext<S>} ctx The context of the unit.
   * @returns {void | Promise<void>} Resolves when the change is handled.
   */
  pageChange?(path: string, ctx: IUnitContext<S>): void | Promise<void>;
  /**
   * @summary Continues the work after `suspend`.
   * @description If it throws, the unit goes to `FAILED`.
   * @example
   * Continuing a poller
   * ```ts
   * resume: () => resumePolling(),
   * ```
   * @param {IUnitContext<S>} ctx The context of the unit.
   * @returns {void | Promise<void>} Resolves when the work continues.
   */
  resume?(ctx: IUnitContext<S>): void | Promise<void>;
  /**
   * @summary The processors of the unit: work that can run in a worker (ARCHITECTURE §8).
   * @description The kernel starts them before `init`. Reach them with `ctx.processor(id)`.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  readonly processors?: readonly IProcessorDef<any, any>[];
  /**
   * @summary The child units of the unit (ARCHITECTURE §3.1).
   * @description A failed feature does not fail its parent. The parent is `DEGRADED` instead.
   */
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  readonly features?: readonly IUnitDefinition<any, any>[];
  /**
   * @summary Builds the commands and views of the unit.
   * @description The kernel calls it after `init` and the features start. The
   * result is the {@linkcode IControlInterface} that other units and applications use.
   * @example
   * A command and the state view
   * ```ts
   * control: (ctx) => ({
   *   commands: { increment: () => ctx.state.update((s) => void s.count++) },
   *   views: { state: ctx.state.readable },
   * }),
   * ```
   * @param {IUnitContext<S>} ctx The context of the unit.
   * @returns {C} The control interface.
   */
  control(ctx: IUnitContext<S>): C;
}

/**
 * @summary A status in which a unit runs: `READY`, `BUSY` or `DEGRADED`.
 * @example
 * Narrowing a status
 * ```ts
 * if (isRunningStatus(status)) useUnit(status); // status: TRunningStatus
 * ```
 * @public
 */
export type TRunningStatus = (typeof RUNNING_STATUSES)[number];
