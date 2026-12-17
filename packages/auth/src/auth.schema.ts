/**
 * @fileoverview
 * @summary The run-time checks of `@webkrnl/auth`.
 * @author MathAid
 */
import { isOneOf } from '@webkrnl/core';

import { AUTH_STATUSES, AUTH_CHANGE_REASONS, AUTH_PERSIST_MODES } from './auth.const';
import type { TAuthStatus, TAuthChangeReason, TAuthPersist } from './auth.types';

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

/**
 * @summary Tells whether a value is an auth change reason ({@linkcode TAuthChangeReason}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isAuthChangeReason('login'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isAuthChangeReason('LOGIN'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TAuthChangeReason}.
 * @public
 */
export function isAuthChangeReason(value: unknown): value is TAuthChangeReason {
  return isOneOf(AUTH_CHANGE_REASONS, value);
}

/**
 * @summary Tells whether a value is an auth persist ({@linkcode TAuthPersist}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isAuthPersist('encrypted'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isAuthPersist('ENCRYPTED'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TAuthPersist}.
 * @public
 */
export function isAuthPersist(value: unknown): value is TAuthPersist {
  return isOneOf(AUTH_PERSIST_MODES, value);
}
