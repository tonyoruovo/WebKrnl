/**
 * @fileoverview
 * @summary The run-time checks of `@webkrnl/security`.
 * @author MathAid
 */
import { isOneOf, ValidationError, isPOJO } from '@webkrnl/core';

import { AUTH_STATUSES, AUTH_CHANGE_REASONS, AUTH_PERSIST_MODES } from './auth.const';
import type {
  TAuthStatus,
  TAuthChangeReason,
  TAuthPersist,
  IAuthChanged,
  IAuthSession,
  IAuthUser,
} from './auth.types';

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

/**
 * @summary Tells whether a value is an {@linkcode IAuthUser}.
 * @description The user is part of the session that Auth saves in Storage and sends to the other tabs. Check a value that comes from outside the program before you use it.
 * @example
 * Example 1: A valid value
 * ```ts
 * isAuthUser(createAuthUser({ id: 'u1', name: 'Ada' })); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isAuthUser({ id: '', roles: [] }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode IAuthUser}.
 * @public
 */
export function isAuthUser(value: unknown): value is IAuthUser {
  return (
    isPOJO(value) &&
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    (value.name === undefined || typeof value.name === 'string') &&
    Array.isArray(value.roles) &&
    value.roles.every((item) => typeof item === 'string') &&
    Array.isArray(value.permissions) &&
    value.permissions.every((item) => typeof item === 'string') &&
    Number.isInteger(value.level) &&
    (value.level as number) >= 0
  );
}

/**
 * @summary Throws when a value is not an {@linkcode IAuthUser}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertAuthUser(value); // value is now typed as IAuthUser
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertAuthUser({ id: '', roles: [] }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode IAuthUser}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode IAuthUser}.
 * @public
 */
export function assertAuthUser(value: unknown): asserts value is IAuthUser {
  if (!isAuthUser(value)) throw new ValidationError('IAuthUser');
}

/**
 * @summary Tells whether a value is an {@linkcode IAuthSession}.
 * @description Auth saves the session in Storage and reads it back at the next start. Check a value that comes from outside the program before you use it.
 * @example
 * Example 1: A valid value
 * ```ts
 * isAuthSession(createAuthSession({ user: createAuthUser({ id: 'u1' }), accessToken: 'token-1' })); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isAuthSession({ user: { id: 'u1' }, accessToken: 'token-1' }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode IAuthSession}.
 * @public
 */
export function isAuthSession(value: unknown): value is IAuthSession {
  return (
    isPOJO(value) &&
    isAuthUser(value.user) &&
    typeof value.accessToken === 'string' &&
    value.accessToken.length > 0 &&
    (value.refreshToken === null || typeof value.refreshToken === 'string') &&
    (value.accessExpiresAt === null ||
      (typeof value.accessExpiresAt === 'number' && Number.isFinite(value.accessExpiresAt)))
  );
}

/**
 * @summary Throws when a value is not an {@linkcode IAuthSession}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertAuthSession(value); // value is now typed as IAuthSession
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertAuthSession({ user: { id: 'u1' }, accessToken: 'token-1' }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode IAuthSession}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode IAuthSession}.
 * @public
 */
export function assertAuthSession(value: unknown): asserts value is IAuthSession {
  if (!isAuthSession(value)) throw new ValidationError('IAuthSession');
}

/**
 * @summary Tells whether a value is an {@linkcode IAuthChanged}.
 * @description It is the payload of the `auth:changed` broadcast, which other units and other tabs receive. Check a value that comes from outside the program before you use it.
 * @example
 * Example 1: A valid value
 * ```ts
 * isAuthChanged(createAuthChanged({ status: 'AUTHENTICATED', userId: 'u1', reason: 'login' })); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isAuthChanged({ status: 'signed-in', userId: null, reason: 'login' }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode IAuthChanged}.
 * @public
 */
export function isAuthChanged(value: unknown): value is IAuthChanged {
  return (
    isPOJO(value) &&
    isAuthStatus(value.status) &&
    (value.userId === null || typeof value.userId === 'string') &&
    isAuthChangeReason(value.reason)
  );
}

/**
 * @summary Throws when a value is not an {@linkcode IAuthChanged}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertAuthChanged(value); // value is now typed as IAuthChanged
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertAuthChanged({ status: 'signed-in', userId: null, reason: 'login' }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode IAuthChanged}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode IAuthChanged}.
 * @public
 */
export function assertAuthChanged(value: unknown): asserts value is IAuthChanged {
  if (!isAuthChanged(value)) throw new ValidationError('IAuthChanged');
}
