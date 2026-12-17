/**
 * @fileoverview
 * @summary The constants of `@webkrnl/auth`.
 * @author MathAid
 */

/**
 * @summary The id of the Auth subsystem.
 * @public
 */
export const AUTH_ID = 'auth';

/**
 * @summary The Window broadcast after each change of the session. The payload is an {@linkcode IAuthChanged}.
 * @public
 */
export const AUTH_CHANGED = 'auth:changed';

/**
 * @summary The Storage collection that keeps the session.
 * @public
 */
export const SESSION_COLLECTION = 'auth.session';

/** The header that marks the requests of handlers, so they skip the refresh logic. */
export const SKIP = 'x-platform-auth-skip';

/**
 * @summary Every auth status.
 * @description The values of {@linkcode TAuthStatus}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isAuthStatus} to test a value.
 * @constant
 * @internal
 */
export const AUTH_STATUSES = Object.freeze([
  'UNAUTHENTICATED',
  'AUTHENTICATING',
  'AUTHENTICATED',
  'EXPIRED',
  'ERROR',
] as const);
