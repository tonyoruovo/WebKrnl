/**
 * @fileoverview
 * @summary The run-time checks of `@webkrnl/queue`.
 * @author MathAid
 */
import { isOneOf } from '@webkrnl/core';

import { REJECTION_REASONS, DEAD_LETTER_REASONS, SETTLE_OUTCOMES } from './queue.const';
import type { TRejectionReason, TDeadLetterReason, TSettleOutcome } from './queue.types';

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

/**
 * @summary Tells whether a value is a dead letter reason ({@linkcode TDeadLetterReason}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isDeadLetterReason('undeliverable'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isDeadLetterReason('UNDELIVERABLE'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TDeadLetterReason}.
 * @public
 */
export function isDeadLetterReason(value: unknown): value is TDeadLetterReason {
  return isOneOf(DEAD_LETTER_REASONS, value);
}

/**
 * @summary Tells whether a value is a settle outcome ({@linkcode TSettleOutcome}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isSettleOutcome('completed'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isSettleOutcome('COMPLETED'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TSettleOutcome}.
 * @public
 */
export function isSettleOutcome(value: unknown): value is TSettleOutcome {
  return isOneOf(SETTLE_OUTCOMES, value);
}
