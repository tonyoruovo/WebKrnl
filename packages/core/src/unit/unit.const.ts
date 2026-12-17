import type { TUnitStatus } from './unit.types';

/**
 * @summary Every kind of dependency.
 * @description The values of {@linkcode TDependencyKind}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use the validator in the schema file to test a value.
 * @constant
 * @internal
 */
export const DEPENDENCY_KINDS = Object.freeze(['required', 'optional'] as const);

/**
 * @summary Every status a unit can be in.
 * @description
 * The statuses in declaration order: `UNINITIALIZED`, `INITIALIZING`, `READY`,
 * `BUSY`, `DEGRADED`, `SUSPENDED`, `FAILED`, `DESTROYING`, `DESTROYED`.
 * {@linkcode TUnitStatus} is derived from this tuple.
 *
 * @example
 * Listing every status, for example in a debug panel
 * ```ts
 * for (const status of UNIT_STATUSES) console.log(status);
 * ```
 *
 * @constant
 * @public
 */
export const UNIT_STATUSES = Object.freeze([
  'UNINITIALIZED',
  'INITIALIZING',
  'READY',
  'BUSY',
  'DEGRADED',
  'SUSPENDED',
  'FAILED',
  'DESTROYING',
  'DESTROYED',
] as const);

/**
 * @summary The allowed transitions, from each status.
 * @description
 * Maps every {@linkcode TUnitStatus} to the statuses it may move to.
 * `FAILED -> INITIALIZING` is a restart. `DESTROYING` is reachable from every
 * live status, and `DESTROYED` has no way out.
 *
 * @example
 * Where a running unit can go
 * ```ts
 * TRANSITIONS.READY; // ['BUSY', 'DEGRADED', 'SUSPENDED', 'FAILED', 'DESTROYING']
 * ```
 *
 * @constant
 * @public
 */
export const TRANSITIONS: Readonly<Record<TUnitStatus, readonly TUnitStatus[]>> = Object.freeze({
  UNINITIALIZED: ['INITIALIZING', 'DESTROYING'],
  INITIALIZING: ['READY', 'DEGRADED', 'FAILED', 'DESTROYING'],
  READY: ['BUSY', 'DEGRADED', 'SUSPENDED', 'FAILED', 'INITIALIZING', 'DESTROYING'],
  BUSY: ['READY', 'DEGRADED', 'SUSPENDED', 'FAILED', 'INITIALIZING', 'DESTROYING'],
  DEGRADED: ['READY', 'SUSPENDED', 'FAILED', 'INITIALIZING', 'DESTROYING'],
  SUSPENDED: ['READY', 'DEGRADED', 'FAILED', 'INITIALIZING', 'DESTROYING'],
  FAILED: ['INITIALIZING', 'DESTROYING'],
  DESTROYING: ['DESTROYED'],
  DESTROYED: [],
});

/**
 * @summary The statuses in which a unit serves requests: `READY`, `BUSY` and `DEGRADED`.
 * @description
 * A dependency is met, a control interface is available, and packets are
 * delivered only while the unit's status is in this set.
 *
 * @example
 * Checking whether a unit can be used
 * ```ts
 * if (RUNNING_STATUSES.has(kernel.unit('auth').lifecycle.getSnapshot().status)) login();
 * ```
 *
 * @constant
 * @public
 */
export const RUNNING_STATUSES: ReadonlySet<TUnitStatus> = new Set(['READY', 'BUSY', 'DEGRADED']);

/**
 * @summary Every reason a unit wipes the data of the user.
 * @description The values of {@linkcode TSignOutReason}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use the validator in the schema file to test a value.
 * @constant
 * @internal
 */
export const SIGN_OUT_REASONS = Object.freeze(['sign-out', 'user-changed'] as const);
