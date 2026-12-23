import type { TUnitStatus } from './unit.types';

/**
 * @summary Thrown when a unit is asked to make a transition the state machine forbids.
 *
 * @description
 * Carries the unit's id and both statuses as `unitId`, `from` and `to`.
 *
 * It signals a bug in whatever drove the lifecycle (normally the kernel), not
 * a runtime condition an application should recover from.
 *
 * @example
 * Example 1: Inspecting the failed transition
 * ```ts
 * try {
 *   lifecycle.transition('READY');
 * } catch (error) {
 *   if (error instanceof IllegalTransitionError) console.error(error.from, '->', error.to);
 * }
 * ```
 *
 * @example
 * Example 2: The message names the unit
 * ```ts
 * new IllegalTransitionError('auth', 'DESTROYED', 'READY').message;
 * // '[auth] Illegal lifecycle transition DESTROYED -> READY.'
 * ```
 *
 * @public
 */
export class IllegalTransitionError extends Error {
  /**
   * @summary The name of the error class: `'IllegalTransitionError'`.
   */
  override readonly name = 'IllegalTransitionError';

  /**
   * @summary Creates the error for one refused transition.
   * @param {string} unitId The full id of the unit.
   * @param {TUnitStatus} from The current status.
   * @param {TUnitStatus} to The status that was asked for.
   */
  constructor(
    /**
     * @summary The full id of the unit.
     */
    readonly unitId: string,
    /**
     * @summary The status of the unit when the transition was asked for.
     */
    readonly from: TUnitStatus,
    /**
     * @summary The status that the transition table does not allow from `from`.
     */
    readonly to: TUnitStatus,
  ) {
    super(`[${unitId}] Illegal lifecycle transition ${from} -> ${to}.`);
  }
}

/**
 * @summary Thrown when required dependencies form a cycle.
 *
 * @description
 * `cycle` lists the ids along the cycle, starting and ending with the same
 * id. The kernel throws it from its constructor, before anything starts.
 *
 * @example
 * Example 1: Printing the cycle
 * ```ts
 * try {
 *   new Kernel(subsystems);
 * } catch (error) {
 *   if (error instanceof DependencyCycleError) console.error(error.cycle.join(' -> '));
 * }
 * ```
 *
 * @example
 * Example 2: The message
 * ```ts
 * new DependencyCycleError(['a', 'b', 'a']).message;
 * // 'Required dependencies form a cycle: a -> b -> a.'
 * ```
 *
 * @public
 */
export class DependencyCycleError extends Error {
  /**
   * @summary The name of the error class: `'DependencyCycleError'`.
   */
  override readonly name = 'DependencyCycleError';

  /**
   * @summary Creates the error for one cycle.
   * @param {readonly string[]} cycle The ids along the cycle. The first id is repeated at the end.
   */
  constructor(
    /**
     * @summary The ids along the cycle, for example `['a', 'b', 'a']`.
     * @description The first id is repeated at the end, so the list shows the full loop.
     */
    readonly cycle: readonly string[],
  ) {
    super(`Required dependencies form a cycle: ${cycle.join(' -> ')}.`);
  }
}

/**
 * @summary Thrown when a packet targets a subsystem that cannot receive it.
 *
 * @description
 * `unitId` is the target and `status` says why: `'unknown'`, `'features are
 * not addressable'`, `'it does not receive packets'`, or its lifecycle status
 * when it is not running.
 *
 * @example
 * Example 1: Retrying once the target runs
 * ```ts
 * try {
 *   await ctx.port.request({ eventId: 'sync:pull', payload: null, target: 'sync' });
 * } catch (error) {
 *   if (error instanceof UnitUnavailableError && error.status === 'SUSPENDED') scheduleRetry();
 * }
 * ```
 *
 * @example
 * Example 2: The message
 * ```ts
 * new UnitUnavailableError('sync', 'FAILED').message; // 'Subsystem "sync" cannot receive packets (FAILED).'
 * ```
 *
 * @public
 */
export class UnitUnavailableError extends Error {
  /**
   * @summary The name of the error class: `'UnitUnavailableError'`.
   */
  override readonly name = 'UnitUnavailableError';

  /**
   * @summary Creates the error for one target.
   * @param {string} unitId The id of the target.
   * @param {string} status The reason: a lifecycle status or a short text.
   */
  constructor(
    /**
     * @summary The id of the target that cannot receive the packet.
     */
    readonly unitId: string,
    /**
     * @summary Why the target cannot receive the packet.
     * @description It is a lifecycle status (for example `SUSPENDED`) when the
     * target exists but does not run. Otherwise it is a short text: `unknown`,
     * `features are not addressable` or `it does not receive packets`. The
     * Queue retries only for a lifecycle status.
     */
    readonly status: string,
  ) {
    super(`Subsystem "${unitId}" cannot receive packets (${status}).`);
  }
}

/**
 * @summary A unit definition, or the set of units of a kernel, is not valid.
 * @description The id is empty or holds a `/`, two units have the same id, or a centralized subsystem requires a subsystem that is not centralized. It extends `Error`, so code that catches an `Error` still works.
 * @example
 * Example 1
 * ```ts
 * new Kernel([auth, auth]); // throws UnitDefinitionError: registered twice
 * ```
 * @example
 * Example 2: Telling it apart
 * ```ts
 * catch (error) { if (error instanceof UnitDefinitionError) fixTheConfig(); }
 * ```
 * @public
 */
export class UnitDefinitionError extends Error {
  /**
   * @summary The name of the error class: `'UnitDefinitionError'`, or the name of a subclass.
   * @description The type is `string`, so that a subclass such as `DuplicateUnitError` can set its own name.
   */
  override readonly name: string = 'UnitDefinitionError';

  /**
   * @summary Creates the error.
   * @param {string} message What went wrong, and what the caller can do.
   */
  constructor(message: string) {
    super(message);
  }
}
