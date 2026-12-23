import { isOneOf } from '../shared/shared.schema';

import {
  DEPENDENCY_KINDS,
  RUNNING_STATUSES,
  SIGN_OUT_REASONS,
  TRANSITIONS,
  DEPENDENCY_KIND,
} from './unit.const';
import type {
  IDependency,
  TDependencyKind,
  TRunningStatus,
  TSignOutReason,
  TUnitStatus,
} from './unit.types';

/**
 * @summary Tells whether a dependency is required.
 *
 * @example
 * Example 1: The default is required
 * ```ts
 * isRequired({ target: 'storage' }); // true
 * ```
 *
 * @example
 * Example 2: An optional dependency
 * ```ts
 * isRequired({ target: 'consent', kind: 'optional' }); // false
 * ```
 *
 * @param {Dependency} dependency The dependency.
 * @returns {boolean} `true` unless `kind` is `optional`.
 *
 * @public
 */
export function isRequired(dependency: IDependency): boolean {
  return (dependency.kind ?? DEPENDENCY_KIND.REQUIRED) === DEPENDENCY_KIND.REQUIRED;
}

/**
 * @summary Tells whether `from -> to` is an allowed transition.
 *
 * @description
 * Looks `to` up in {@linkcode TRANSITIONS}`[from]`. It is a pure check: it
 * does not change any lifecycle.
 *
 * @example
 * Example 1: A restart is allowed
 * ```ts
 * canTransition('FAILED', 'INITIALIZING'); // true
 * ```
 *
 * @example
 * Example 2: Skipping initialization is not
 * ```ts
 * canTransition('UNINITIALIZED', 'READY'); // false
 * ```
 *
 * @param {TUnitStatus} from The current status.
 * @param {TUnitStatus} to The requested status.
 * @returns {boolean} `true` when the transition is allowed.
 *
 * @public
 */
export function canTransition(from: TUnitStatus, to: TUnitStatus): boolean {
  return TRANSITIONS[from].includes(to);
}

/**
 * @summary Tells whether a value is a dependency kind ({@linkcode TDependencyKind}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isDependencyKind('optional'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isDependencyKind('soft'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TDependencyKind}.
 * @public
 */
export function isDependencyKind(value: unknown): value is TDependencyKind {
  return isOneOf(DEPENDENCY_KINDS, value);
}

/**
 * @summary Tells whether a value is a sign-out reason ({@linkcode TSignOutReason}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isSignOutReason('sign-out'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isSignOutReason('expired'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TSignOutReason}.
 * @public
 */
export function isSignOutReason(value: unknown): value is TSignOutReason {
  return isOneOf(SIGN_OUT_REASONS, value);
}

/**
 * @summary Tells whether a unit with this status runs ({@linkcode TRunningStatus}).
 * @description A dependency is met, a control interface is available, and
 * packets are delivered only while the status of the unit is `READY`, `BUSY`
 * or `DEGRADED`.
 * @example
 * Example 1: A running unit
 * ```ts
 * isRunningStatus('DEGRADED'); // true
 * ```
 * @example
 * Example 2: A unit that does not run
 * ```ts
 * isRunningStatus('SUSPENDED'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TRunningStatus}.
 * @public
 */
export function isRunningStatus(value: unknown): value is TRunningStatus {
  return isOneOf(RUNNING_STATUSES, value);
}
