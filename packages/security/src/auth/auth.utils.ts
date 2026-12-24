/**
 * @fileoverview
 * @summary The constructors of `@webkrnl/security`.
 * @author MathAid
 */

import { assertAuthChanged, assertAuthSession, assertAuthUser } from './auth.schema';
import type { IAuthChanged, IAuthSession, IAuthUser } from './auth.types';

/**
 * @summary Creates an {@linkcode IAuthUser} and checks it.
 * @description The user is part of the session that Auth saves in Storage and sends to the other tabs. The keys that are not given get their defaults (`roles` [], `permissions` [], `level` 0). The result is a new object.
 * @example
 * Example 1: A value with its defaults
 * ```ts
 * createAuthUser({ id: 'u1', name: 'Ada' });
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * createAuthUser({ id: '', roles: [] } as never); // throws ValidationError
 * ```
 * @param {Omit<IAuthUser, 'roles' | 'permissions' | 'level'> & Partial<Pick<IAuthUser, 'roles' | 'permissions' | 'level'>>} fields The keys of the value.
 * @returns {IAuthUser} The new value.
 * @throws {ValidationError} When a key has a wrong type or value.
 * @public
 */
export function createAuthUser(
  fields: Omit<IAuthUser, 'roles' | 'permissions' | 'level'> &
    Partial<Pick<IAuthUser, 'roles' | 'permissions' | 'level'>>,
): IAuthUser {
  const value = { roles: [], permissions: [], level: 0, ...fields };
  assertAuthUser(value);
  return value as IAuthUser;
}

/**
 * @summary Creates an {@linkcode IAuthSession} and checks it.
 * @description Auth saves the session in Storage and reads it back at the next start. The keys that are not given get their defaults (`refreshToken` null, `accessExpiresAt` null). The result is a new object.
 * @example
 * Example 1: A value with its defaults
 * ```ts
 * createAuthSession({ user: createAuthUser({ id: 'u1' }), accessToken: 'token-1' });
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * createAuthSession({ user: { id: 'u1' }, accessToken: 'token-1' } as never); // throws ValidationError
 * ```
 * @param {Omit<IAuthSession, 'refreshToken' | 'accessExpiresAt'> & Partial<Pick<IAuthSession, 'refreshToken' | 'accessExpiresAt'>>} fields The keys of the value.
 * @returns {IAuthSession} The new value.
 * @throws {ValidationError} When a key has a wrong type or value.
 * @public
 */
export function createAuthSession(
  fields: Omit<IAuthSession, 'refreshToken' | 'accessExpiresAt'> &
    Partial<Pick<IAuthSession, 'refreshToken' | 'accessExpiresAt'>>,
): IAuthSession {
  const value = { refreshToken: null, accessExpiresAt: null, ...fields };
  assertAuthSession(value);
  return value as IAuthSession;
}

/**
 * @summary Creates an {@linkcode IAuthChanged} and checks it.
 * @description It is the payload of the `auth:changed` broadcast, which other units and other tabs receive. The keys that are not given get their defaults (`userId` null). The result is a new object.
 * @example
 * Example 1: A value with its defaults
 * ```ts
 * createAuthChanged({ status: 'AUTHENTICATED', userId: 'u1', reason: 'login' });
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * createAuthChanged({ status: 'signed-in', userId: null, reason: 'login' } as never); // throws ValidationError
 * ```
 * @param {Omit<IAuthChanged, 'userId'> & Partial<Pick<IAuthChanged, 'userId'>>} fields The keys of the value.
 * @returns {IAuthChanged} The new value.
 * @throws {ValidationError} When a key has a wrong type or value.
 * @public
 */
export function createAuthChanged(
  fields: Omit<IAuthChanged, 'userId'> & Partial<Pick<IAuthChanged, 'userId'>>,
): IAuthChanged {
  const value = { userId: null, ...fields };
  assertAuthChanged(value);
  return value as IAuthChanged;
}
