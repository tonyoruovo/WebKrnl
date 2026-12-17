/**
 * @fileoverview
 * @summary The validators of `@webkrnl/network`.
 * @author MathAid
 */
import { isOneOf } from '@webkrnl/core';

import { HTTP_METHODS, CACHE_STRATEGIES, RESPONSE_TYPES, BREAKER_STATUSES } from './network.const';
import type { THttpMethod, TCacheStrategy, TResponseType, TBreakerStatus } from './network.types';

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
 * @summary Tells whether a value is a breaker status ({@linkcode TBreakerStatus}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isBreakerStatus('closed'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isBreakerStatus('CLOSED'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TBreakerStatus}.
 * @public
 */
export function isBreakerStatus(value: unknown): value is TBreakerStatus {
  return isOneOf(BREAKER_STATUSES, value);
}
