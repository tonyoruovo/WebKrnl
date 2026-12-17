/**
 * @fileoverview
 * @summary The run-time checks of `@webkrnl/queue`.
 * @author MathAid
 */
import { isOneOf } from '@webkrnl/core';

import { REJECTION_REASONS } from './queue.const';
import type { TRejectionReason } from './queue.types';

/**
 * @summary Tells whether a value is a rejection reason ({@linkcode TRejectionReason}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isRejectionReason('scope'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isRejectionReason('SCOPE'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TRejectionReason}.
 * @public
 */
export function isRejectionReason(value: unknown): value is TRejectionReason {
  return isOneOf(REJECTION_REASONS, value);
}
