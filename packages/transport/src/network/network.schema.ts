/**
 * @fileoverview
 * @summary The validators of `@webkrnl/transport`.
 * @author MathAid
 */
import { isOneOf, ValidationError, isPOJO } from '@webkrnl/core';

import {
  HTTP_METHODS,
  CACHE_STRATEGIES,
  RESPONSE_TYPES,
  RETRYABLE_STATUSES,
} from './network.const';
import type { THttpMethod, TCacheStrategy, TResponseType, ICacheEntry } from './network.types';

/** @internal */
export function isRawBody(body: unknown): body is BodyInit {
  return (
    typeof body === 'string' ||
    (typeof Blob !== 'undefined' && body instanceof Blob) ||
    (typeof FormData !== 'undefined' && body instanceof FormData) ||
    (typeof URLSearchParams !== 'undefined' && body instanceof URLSearchParams) ||
    (typeof ReadableStream !== 'undefined' && body instanceof ReadableStream) ||
    body instanceof ArrayBuffer ||
    ArrayBuffer.isView(body)
  );
}

/**
 * @summary Tells whether a value is a http method ({@linkcode THttpMethod}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isHttpMethod('GET'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isHttpMethod('get'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode THttpMethod}.
 * @public
 */
export function isHttpMethod(value: unknown): value is THttpMethod {
  return isOneOf(HTTP_METHODS, value);
}

/**
 * @summary Tells whether a value is a cache strategy ({@linkcode TCacheStrategy}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isCacheStrategy('network-only'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isCacheStrategy('NETWORK-ONLY'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TCacheStrategy}.
 * @public
 */
export function isCacheStrategy(value: unknown): value is TCacheStrategy {
  return isOneOf(CACHE_STRATEGIES, value);
}

/**
 * @summary Tells whether a value is a response type ({@linkcode TResponseType}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isResponseType('auto'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isResponseType('AUTO'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TResponseType}.
 * @public
 */
export function isResponseType(value: unknown): value is TResponseType {
  return isOneOf(RESPONSE_TYPES, value);
}

/**
 * @summary Tells whether Network retries a response with this HTTP status.
 * @description Network retries 408, 425, 429, 500, 502, 503 and 504
 * ({@linkcode RETRYABLE_STATUSES}), and only for an idempotent request or a
 * request with an `idempotencyKey`.
 * @example
 * Example 1: A busy server
 * ```ts
 * isRetryableStatus(503); // true
 * ```
 * @example
 * Example 2: A client error
 * ```ts
 * isRetryableStatus(404); // false
 * ```
 * @param {unknown} status The status to test.
 * @returns {boolean} `true` when Network retries this status.
 * @public
 */
export function isRetryableStatus(status: unknown): boolean {
  return isOneOf(RETRYABLE_STATUSES, status);
}

/**
 * @summary Tells whether a value is an {@linkcode ICacheEntry}.
 * @description Network keeps cached responses in Storage and reads them back offline. Check a value that comes from outside the program before you use it.
 * @example
 * Example 1: A valid value
 * ```ts
 * isCacheEntry(createCacheEntry({ status: 200, data: { ok: true }, storedAt: 1, expiresAt: 2 })); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isCacheEntry({ status: '200', data: null, storedAt: 1, expiresAt: 2 }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode ICacheEntry}.
 * @public
 */
export function isCacheEntry(value: unknown): value is ICacheEntry {
  return (
    isPOJO(value) &&
    Number.isInteger(value.status) &&
    (value.status as number) >= 0 &&
    isPOJO(value.headers) &&
    Object.values(value.headers).every((item) => typeof item === 'string') &&
    'data' in value &&
    (value.etag === null || typeof value.etag === 'string') &&
    typeof value.storedAt === 'number' &&
    Number.isFinite(value.storedAt) &&
    value.storedAt >= 0 &&
    typeof value.expiresAt === 'number' &&
    Number.isFinite(value.expiresAt) &&
    value.expiresAt >= 0
  );
}

/**
 * @summary Throws when a value is not an {@linkcode ICacheEntry}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertCacheEntry(value); // value is now typed as ICacheEntry
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertCacheEntry({ status: '200', data: null, storedAt: 1, expiresAt: 2 }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode ICacheEntry}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode ICacheEntry}.
 * @public
 */
export function assertCacheEntry(value: unknown): asserts value is ICacheEntry {
  if (!isCacheEntry(value)) throw new ValidationError('ICacheEntry');
}
