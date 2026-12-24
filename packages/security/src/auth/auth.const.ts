import { namedValues } from '@webkrnl/core';

/**
 * @fileoverview
 * @summary The constants of `@webkrnl/security`.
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

/**
 * @summary The values of `AUTH_STATUSES`, by name (C-06).
 * @description Code reads a value by its name, for example `AUTH_STATUS.UNAUTHENTICATED`,
 * in place of the string. The object is frozen.
 * @constant
 * @internal
 */
export const AUTH_STATUS = namedValues(AUTH_STATUSES);

/**
 * @summary Every auth change reason.
 * @description The values of {@linkcode TAuthChangeReason}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isAuthChangeReason} to test a value.
 * @constant
 * @internal
 */
export const AUTH_CHANGE_REASONS = Object.freeze([
  'login',
  'logout',
  'refresh',
  'expired',
  'restore',
] as const);

/**
 * @summary Every auth persist.
 * @description The values of {@linkcode TAuthPersist}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isAuthPersist} to test a value.
 * @constant
 * @internal
 */
export const AUTH_PERSIST_MODES = Object.freeze(['encrypted', 'plain'] as const);

/**
 * @summary The id of the Network subsystem (`@webkrnl/transport`).
 * @description `@webkrnl/security` does not depend on `@webkrnl/transport`, so it keeps its own copy.
 * It must equal `NETWORK_ID` of `@webkrnl/transport`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const NETWORK_ID = 'transport/network';

/**
 * @summary The id of the Storage subsystem (`@webkrnl/state`).
 * @description `@webkrnl/security` does not depend on `@webkrnl/state`, so it keeps its own copy.
 * It must equal `STORAGE_ID` of `@webkrnl/state`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const STORAGE_ID = 'state/storage';

/**
 * @summary The id of the Window transport subsystem (`@webkrnl/transport`).
 * @description `@webkrnl/security` does not depend on `@webkrnl/transport`, so it keeps its own copy.
 * It must equal `WINDOW_TRANSPORT_ID` of `@webkrnl/transport`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const WINDOW_TRANSPORT_ID = 'transport/window';

/**
 * @summary The name of the Web Lock that lets one tab at a time refresh the session.
 * @constant
 * @internal
 */
export const REFRESH_LOCK_NAME = 'platform-auth:refresh';

/**
 * @summary The default number of retries of a failed refresh.
 * @constant
 * @internal
 */
export const DEFAULT_REFRESH_RETRIES = 3;

/**
 * @summary The default wait before the first retry of a refresh, in milliseconds.
 * @constant
 * @internal
 */
export const DEFAULT_REFRESH_RETRY_BASE_MS = 500;

/**
 * @summary The default backoff formula of the retries of a refresh.
 * @constant
 * @internal
 */
export const DEFAULT_REFRESH_RETRY_STRATEGY = 'exponential-jitter' as const;

/**
 * @summary The key of the session record in the session collection of Storage.
 * @constant
 * @internal
 */
export const SESSION_KEY = 'current';
