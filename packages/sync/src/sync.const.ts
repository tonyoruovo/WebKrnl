/**
 * @fileoverview
 * @summary The constants of `@webkrnl/sync`.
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
 * @summary Every change state.
 * @description The values of {@linkcode TChangeState}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isChangeState} to test a value.
 * @constant
 * @internal
 */
export const CHANGE_STATES = Object.freeze(['waiting', 'failed', 'conflict'] as const);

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
