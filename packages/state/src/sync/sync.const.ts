import { namedValues } from '@webkrnl/core';

/**
 * @fileoverview
 * @summary The constants of `@webkrnl/state`.
 * @author MathAid
 */

/**
 * @summary The id of the Sync subsystem.
 * @public
 */
export const SYNC_ID = 'sync';

/**
 * @summary The Tab broadcast after each run that did something. The payload is a {@linkcode ISyncReport}.
 * @public
 */
export const SYNC_COMPLETED = 'sync:completed';

/**
 * @summary The Tab broadcast when a change fails for good. The payload is a {@linkcode ISyncFailed}.
 * @public
 */
export const SYNC_FAILED = 'sync:failed';

/**
 * @summary Every change op.
 * @description The values of {@linkcode TChangeOp}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isChangeOp} to test a value.
 * @constant
 * @internal
 */
export const CHANGE_OPS = Object.freeze(['create', 'update', 'delete'] as const);

/**
 * @summary The values of `CHANGE_OPS`, by name (C-06).
 * @description Code reads a value by its name, for example `CHANGE_OP.CREATE`,
 * in place of the string. The object is frozen.
 * @constant
 * @internal
 */
export const CHANGE_OP = namedValues(CHANGE_OPS);

/**
 * @summary Every change state.
 * @description The values of {@linkcode TChangeState}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isChangeState} to test a value.
 * @constant
 * @internal
 */
export const CHANGE_STATES = Object.freeze(['waiting', 'failed', 'conflict'] as const);

/**
 * @summary The values of `CHANGE_STATES`, by name (C-06).
 * @description Code reads a value by its name, for example `CHANGE_STATE.WAITING`,
 * in place of the string. The object is frozen.
 * @constant
 * @internal
 */
export const CHANGE_STATE = namedValues(CHANGE_STATES);

/**
 * @summary Every conflict strategy.
 * @description The values of {@linkcode TConflictStrategy}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isConflictStrategy} to test a value.
 * @constant
 * @internal
 */
export const CONFLICT_STRATEGIES = Object.freeze([
  'server-wins',
  'client-wins',
  'merge',
  'manual',
] as const);

/**
 * @summary Every sync status.
 * @description The values of {@linkcode TSyncStatus}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isSyncStatus} to test a value.
 * @constant
 * @internal
 */
export const SYNC_STATUSES = Object.freeze([
  'IDLE',
  'SYNCING',
  'OFFLINE',
  'PAUSED',
  'ERROR',
] as const);

/**
 * @summary Every remote change op.
 * @description The values of {@linkcode TRemoteChangeOp}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isRemoteChangeOp} to test a value.
 * @constant
 * @internal
 */
export const REMOTE_CHANGE_OPS = Object.freeze(['upsert', 'delete'] as const);

/**
 * @summary Every conflict choice.
 * @description The values of {@linkcode TConflictChoice}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isConflictChoice} to test a value.
 * @constant
 * @internal
 */
export const CONFLICT_CHOICES = Object.freeze(['local', 'remote'] as const);

/**
 * @summary The full id of Network, a member of the Transport group: `transport/network`.
 * @description Sync pushes and pulls through Network (ARCHITECTURE §26.3). It
 * must equal the id of the group and the id of Network of `@webkrnl/transport`.
 * A test in `@webkrnl/platform` checks this.
 * @constant {'transport/network'}
 * @internal
 */
export const NETWORK_ID = 'transport/network';

/**
 * @summary The id of the Auth subsystem (`@webkrnl/security`).
 * @description `@webkrnl/state` does not depend on `@webkrnl/security`, so it keeps its own copy.
 * It must equal `AUTH_ID` of `@webkrnl/security`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const AUTH_ID = 'security/auth';

/**
 * @summary The id of the Global State subsystem (`@webkrnl/state`).
 * @description `@webkrnl/state` does not depend on `@webkrnl/state`, so it keeps its own copy.
 * It must equal `DEVICE_ID` of `@webkrnl/state`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const DEVICE_ID = 'device';

/**
 * @summary The id of the Storage subsystem (`@webkrnl/state`).
 * @description `@webkrnl/state` does not depend on `@webkrnl/state`, so it keeps its own copy.
 * It must equal `STORAGE_ID` of `@webkrnl/state`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const STORAGE_ID = 'storage';

/**
 * @summary The default wait before the first retry after a transient failure, in milliseconds.
 * @constant
 * @internal
 */
export const DEFAULT_RETRY_BASE_MS = 1_000;

/**
 * @summary The default backoff formula of the retries after a transient failure.
 * @constant
 * @internal
 */
export const DEFAULT_RETRY_STRATEGY = 'exponential-jitter' as const;
