/**
 * @fileoverview
 * @summary The run-time checks of `@webkrnl/notification`.
 * @author MathAid
 */
import { isOneOf } from '@webkrnl/core';

import { CIRCUIT_STATUSES } from './notification.const';
import type { TCircuitStatus } from './notification.types';

/**
 * @summary Tells whether a value is a circuit status ({@linkcode TCircuitStatus}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isCircuitStatus('CLOSED'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isCircuitStatus('closed'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TCircuitStatus}.
 * @public
 */
export function isCircuitStatus(value: unknown): value is TCircuitStatus {
  return isOneOf(CIRCUIT_STATUSES, value);
}
