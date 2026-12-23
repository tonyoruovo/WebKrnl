/**
 * @fileoverview
 * @summary The validators of `@webkrnl/storage`.
 * @author MathAid
 */

import { ValidationError, isPOJO } from '@webkrnl/core';

import { isBackendKind } from '../../storage.schema';

import type { ICacheIndexEntry } from './cache.types';

/**
 * @summary Tells whether a value is an {@linkcode ICacheIndexEntry}.
 * @description The Cache API backend keeps an index entry for each cached response. Check a value that comes from outside the program before you use it.
 * @example
 * Example 1: A valid value
 * ```ts
 * isCacheIndexEntry(createCacheIndexEntry({ written_at: 1 })); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isCacheIndexEntry({ written_at: -1, schema_version: 1, expires_at: null, weight: 1, backend: 'cache' }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode ICacheIndexEntry}.
 * @public
 */
export function isCacheIndexEntry(value: unknown): value is ICacheIndexEntry {
  return (
    isPOJO(value) &&
    Number.isInteger(value.schema_version) &&
    (value.schema_version as number) >= 0 &&
    typeof value.written_at === 'number' &&
    Number.isFinite(value.written_at) &&
    value.written_at >= 0 &&
    (value.expires_at === null ||
      (typeof value.expires_at === 'number' && Number.isFinite(value.expires_at))) &&
    typeof value.weight === 'number' &&
    Number.isFinite(value.weight) &&
    isBackendKind(value.backend)
  );
}

/**
 * @summary Throws when a value is not an {@linkcode ICacheIndexEntry}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertCacheIndexEntry(value); // value is now typed as ICacheIndexEntry
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertCacheIndexEntry({ written_at: -1, schema_version: 1, expires_at: null, weight: 1, backend: 'cache' }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode ICacheIndexEntry}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode ICacheIndexEntry}.
 * @public
 */
export function assertCacheIndexEntry(value: unknown): asserts value is ICacheIndexEntry {
  if (!isCacheIndexEntry(value)) throw new ValidationError('ICacheIndexEntry');
}
