/**
 * @fileoverview
 * @summary The run-time checks of `@webkrnl/realtime`.
 * @author MathAid
 */
import { isOneOf } from '@webkrnl/core';

import { REALTIME_STATUSES } from './realtime.const';
import type { TRealtimeStatus } from './realtime.types';

/**
 * @summary Tells whether a value is a realtime status ({@linkcode TRealtimeStatus}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isRealtimeStatus('connecting'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isRealtimeStatus('CONNECTING'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TRealtimeStatus}.
 * @public
 */
export function isRealtimeStatus(value: unknown): value is TRealtimeStatus {
  return isOneOf(REALTIME_STATUSES, value);
}
