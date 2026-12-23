import { namedValues } from '../shared/shared.utils';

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
 * @summary The values of `DEPENDENCY_KINDS`, by name (C-06).
 * @description Code reads a value by its name, for example `DEPENDENCY_KIND.REQUIRED`,
 * in place of the string. The object is frozen.
 * @example
 * Reading a value by name
 * ```ts
 * requires: [{ target: 'storage', kind: DEPENDENCY_KIND.OPTIONAL }],
 * ```
 * @constant
 * @public
 */
export const DEPENDENCY_KIND = namedValues(DEPENDENCY_KINDS);

/**
 * @summary Every status a unit can be in.
 * @description
 * The statuses in declaration order: `UNINITIALIZED`, `INITIALIZING`, `READY`,
 * `BUSY`, `DEGRADED`, `SUSPENDED`, `FAILED`, `DISABLED`, `DESTROYING`, `DESTROYED`.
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
  'DISABLED',
  'DESTROYING',
  'DESTROYED',
] as const);

/**
 * @summary The values of `UNIT_STATUSES`, by name (C-06).
 * @description Code reads a value by its name, for example `UNIT_STATUS.UNINITIALIZED`,
 * in place of the string. The object is frozen.
 * @example
 * Reading a value by name
 * ```ts
 * if (status === UNIT_STATUS.SUSPENDED) await resume();
 * ```
 * @constant
 * @public
 */
export const UNIT_STATUS = namedValues(UNIT_STATUSES);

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
  UNINITIALIZED: Object.freeze(['INITIALIZING', 'DISABLED', 'DESTROYING'] as const),
  INITIALIZING: Object.freeze(['READY', 'DEGRADED', 'FAILED', 'DESTROYING'] as const),
  READY: Object.freeze([
    'BUSY',
    'DEGRADED',
    'SUSPENDED',
    'FAILED',
    'INITIALIZING',
    'DISABLED',
    'DESTROYING',
  ] as const),
  BUSY: Object.freeze([
    'READY',
    'DEGRADED',
    'SUSPENDED',
    'FAILED',
    'INITIALIZING',
    'DISABLED',
    'DESTROYING',
  ] as const),
  DEGRADED: Object.freeze([
    'READY',
    'SUSPENDED',
    'FAILED',
    'INITIALIZING',
    'DISABLED',
    'DESTROYING',
  ] as const),
  SUSPENDED: Object.freeze([
    'READY',
    'DEGRADED',
    'FAILED',
    'INITIALIZING',
    'DISABLED',
    'DESTROYING',
  ] as const),
  FAILED: Object.freeze(['INITIALIZING', 'DISABLED', 'DESTROYING'] as const),
  DISABLED: Object.freeze(['UNINITIALIZED', 'DESTROYING'] as const),
  DESTROYING: Object.freeze(['DESTROYED'] as const),
  DESTROYED: Object.freeze([] as const),
});

/**
 * @summary The statuses in which a unit serves requests: `READY`, `BUSY` and `DEGRADED`.
 * @description
 * A dependency is met, a control interface is available, and packets are
 * delivered only while the unit's status is in this frozen tuple. Use
 * {@linkcode isRunningStatus} to test a status.
 *
 * @example
 * Checking whether a unit can be used
 * ```ts
 * if (isRunningStatus(kernel.unit('auth').lifecycle.getSnapshot().status)) login();
 * ```
 *
 * @constant
 * @public
 */
export const RUNNING_STATUSES = Object.freeze(['READY', 'BUSY', 'DEGRADED'] as const);

/**
 * @summary Every reason a unit wipes the data of the user.
 * @description The values of {@linkcode TSignOutReason}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use the validator in the schema file to test a value.
 * @constant
 * @internal
 */
export const SIGN_OUT_REASONS = Object.freeze(['sign-out', 'user-changed'] as const);
