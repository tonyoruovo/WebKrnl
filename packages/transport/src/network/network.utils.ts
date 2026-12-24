/**
 * @fileoverview
 * @summary The constructors of `@webkrnl/transport`.
 * @author MathAid
 */

import { assertCacheEntry } from './network.schema';
import type { ICacheEntry } from './network.types';

/**
 * @summary Creates an {@linkcode ICacheEntry} and checks it.
 * @description Network keeps cached responses in Storage and reads them back offline. The keys that are not given get their defaults (`headers` {}, `etag` null). The result is a new object.
 * @example
 * Example 1: A value with its defaults
 * ```ts
 * createCacheEntry({ status: 200, data: { ok: true }, storedAt: 1, expiresAt: 2 });
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * createCacheEntry({ status: '200', data: null, storedAt: 1, expiresAt: 2 } as never); // throws ValidationError
 * ```
 * @param {Omit<ICacheEntry, 'headers' | 'etag'> & Partial<Pick<ICacheEntry, 'headers' | 'etag'>>} fields The keys of the value.
 * @returns {ICacheEntry} The new value.
 * @throws {ValidationError} When a key has a wrong type or value.
 * @public
 */
export function createCacheEntry(
  fields: Omit<ICacheEntry, 'headers' | 'etag'> & Partial<Pick<ICacheEntry, 'headers' | 'etag'>>,
): ICacheEntry {
  const value = { headers: {}, etag: null, ...fields };
  assertCacheEntry(value);
  return value as ICacheEntry;
}
