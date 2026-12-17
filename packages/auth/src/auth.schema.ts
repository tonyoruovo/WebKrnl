/**
 * @fileoverview
 * @summary The run-time checks of `@webkrnl/auth`.
 * @author MathAid
 */
import { isOneOf } from '@webkrnl/core';

import { AUTH_STATUSES } from './auth.const';
import type { TAuthStatus } from './auth.types';

/**
 * @summary Tells whether a value is an auth status ({@linkcode TAuthStatus}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isAuthStatus('UNAUTHENTICATED'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isAuthStatus('unauthenticated'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TAuthStatus}.
 * @public
 */
export function isAuthStatus(value: unknown): value is TAuthStatus {
  return isOneOf(AUTH_STATUSES, value);
}
