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
