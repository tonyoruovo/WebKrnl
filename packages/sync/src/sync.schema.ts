/**
 * @fileoverview
 * @summary The validators of `@webkrnl/sync`.
 * @author MathAid
 */
import { isOneOf } from '@webkrnl/core';

import { CHANGE_OPS, CHANGE_STATES, CONFLICT_STRATEGIES, SYNC_STATUSES } from './sync.const';
import type { TChangeOp, TChangeState, TConflictStrategy, TSyncStatus } from './sync.types';

/**
 * @summary Tells if a push error is permanent: a `status` of 4xx, except 408, 425 and 429.
 * @example
 * Example 1: A validation error
 * ```ts
 * isPermanent({ status: 422 }); // true
 * ```
 * @example
 * Example 2: Offline
 * ```ts
 * isPermanent(new OfflineError('offline', 'r1')); // false
 * ```
 * @param {unknown} error The error.
 * @returns {boolean} `true` when sending the change again cannot work.
 * @public
 */
export function isPermanent(error: unknown): boolean {
  const status = (error as { status?: unknown } | null)?.status;
  return (
    typeof status === 'number' && status >= 400 && status < 500 && ![408, 425, 429].includes(status)
  );
}

/**
 * @summary Tells whether a value is a change op ({@linkcode TChangeOp}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isChangeOp('create'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isChangeOp('CREATE'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TChangeOp}.
 * @public
 */
export function isChangeOp(value: unknown): value is TChangeOp {
  return isOneOf(CHANGE_OPS, value);
}

/**
 * @summary Tells whether a value is a change state ({@linkcode TChangeState}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isChangeState('waiting'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isChangeState('WAITING'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TChangeState}.
 * @public
 */
export function isChangeState(value: unknown): value is TChangeState {
  return isOneOf(CHANGE_STATES, value);
}

/**
 * @summary Tells whether a value is a conflict strategy ({@linkcode TConflictStrategy}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isConflictStrategy('server-wins'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isConflictStrategy('SERVER-WINS'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TConflictStrategy}.
 * @public
 */
export function isConflictStrategy(value: unknown): value is TConflictStrategy {
  return isOneOf(CONFLICT_STRATEGIES, value);
}

/**
 * @summary Tells whether a value is a sync status ({@linkcode TSyncStatus}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isSyncStatus('IDLE'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isSyncStatus('idle'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TSyncStatus}.
 * @public
 */
export function isSyncStatus(value: unknown): value is TSyncStatus {
  return isOneOf(SYNC_STATUSES, value);
}
