/**
 * @fileoverview
 * @summary The constants of `@webkrnl/network`.
 * @author MathAid
 */

import type { TImportance } from '@webkrnl/core';
import { namedValues } from '@webkrnl/core';

/**
 * @summary The id of the Network subsystem.
 * @public
 */
export const NETWORK_ID = 'network';

/** @internal */
export const RANK: Readonly<Record<TImportance, number>> = Object.freeze({
  CRITICAL: 0,
  HIGH: 1,
  MEDIUM: 2,
  LOW: 3,
});

/**
 * @summary Every http method.
 * @description The values of {@linkcode THttpMethod}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isHttpMethod} to test a value.
 * @constant
 * @internal
 */
export const HTTP_METHODS = Object.freeze([
  'GET',
  'HEAD',
  'POST',
  'PUT',
  'PATCH',
  'DELETE',
  'OPTIONS',
] as const);

/**
 * @summary The values of `HTTP_METHODS`, by name (C-06).
 * @description Code reads a value by its name, for example `HTTP_METHOD.GET`,
 * in place of the string. The object is frozen.
 * @constant
 * @internal
 */
export const HTTP_METHOD = namedValues(HTTP_METHODS);

/**
 * @summary Every cache strategy.
 * @description The values of {@linkcode TCacheStrategy}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isCacheStrategy} to test a value.
 * @constant
 * @internal
 */
export const CACHE_STRATEGIES = Object.freeze([
  'network-only',
  'network-first',
  'cache-first',
  'cache-only',
] as const);

/**
 * @summary Every response type.
 * @description The values of {@linkcode TResponseType}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isResponseType} to test a value.
 * @constant
 * @internal
 */
export const RESPONSE_TYPES = Object.freeze([
  'auto',
  'json',
  'text',
  'blob',
  'arrayBuffer',
] as const);

/**
 * @summary The id of the Auth subsystem (`@webkrnl/auth`).
 * @description `@webkrnl/network` does not depend on `@webkrnl/auth`, so it keeps its own copy.
 * It must equal `AUTH_ID` of `@webkrnl/auth`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const AUTH_ID = 'auth';

/**
 * @summary The id of the Global State subsystem (`@webkrnl/global-state`).
 * @description `@webkrnl/network` does not depend on `@webkrnl/global-state`, so it keeps its own copy.
 * It must equal `GLOBAL_STATE_ID` of `@webkrnl/global-state`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const GLOBAL_STATE_ID = 'global-state';

/**
 * @summary The id of the Storage subsystem (`@webkrnl/storage`).
 * @description `@webkrnl/network` does not depend on `@webkrnl/storage`, so it keeps its own copy.
 * It must equal `STORAGE_ID` of `@webkrnl/storage`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const STORAGE_ID = 'storage';

/**
 * @summary The default largest number of retries of a request.
 * @constant
 * @internal
 */
export const DEFAULT_RETRIES = 3;

/**
 * @summary The default wait before the first retry of a request, in milliseconds.
 * @constant
 * @internal
 */
export const DEFAULT_RETRY_BASE_MS = 300;

/**
 * @summary The default backoff formula of the retries of a request.
 * @constant
 * @internal
 */
export const DEFAULT_RETRY_STRATEGY = 'exponential-jitter' as const;

/**
 * @summary The HTTP statuses that a request retries: 408, 425, 429, 500, 502, 503 and 504.
 * @description The tuple is frozen. Use {@linkcode isRetryableStatus} to test a status.
 * @constant
 * @public
 */
export const RETRYABLE_STATUSES = Object.freeze([408, 425, 429, 500, 502, 503, 504] as const);
