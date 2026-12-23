/**
 * @fileoverview
 * @summary Small helpers that the backends and the key functions share.
 * @description
 * `sizeOf` estimates the memory size of a value for quota and eviction
 * decisions. `isNil` and `anyNil` check for `null` and `undefined`. They came
 * from the old `src/libs` and live here so the package has no app-level import.
 *
 * @example
 * Sizing an envelope before eviction
 * ```ts
 * freed += sizeOf(envelope);
 * ```
 *
 * @author MathAid
 */

import {
  isNil,
  assertCanonicalKeySegments,
  assertCorruptEntry,
  assertListResult,
  assertReadResult,
  assertStorageChange,
  assertStorageEnvelope,
} from './storage.schema';
import type {
  ICanonicalKeySegments,
  ICorruptEntry,
  IListResult,
  IReadResult,
  IStorageChange,
  IStorageEnvelope,
} from './storage.types';

/**
 * @summary Estimates the memory size of a value, in bytes.
 *
 * @description
 * Strings count 2 bytes for each UTF-16 code unit, numbers 8, booleans 4 and
 * dates 8. Typed arrays and blobs count their byte length. Arrays and plain
 * objects count the sum of their parts, keys included. It is an estimate for
 * eviction and quota decisions, not an exact measure.
 *
 * @example
 * Example 1: A string
 * ```ts
 * sizeOf('abc'); // 6
 * ```
 *
 * @example
 * Example 2: An envelope
 * ```ts
 * sizeOf({ payload: 'x', weight: 1 }); // 2 * 7 + 2 + 2 * 6 + 8
 * ```
 *
 * @param {unknown} value Any value.
 * @returns {number} The estimated size in bytes. `null` and `undefined` give 0.
 *
 * @public
 */
export function sizeOf(value: unknown): number {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'object') {
    if (ArrayBuffer.isView(value)) return value.byteLength;
    if (typeof Blob !== 'undefined' && value instanceof Blob) return value.size;
    if (value instanceof Date) return 8;
    if (Array.isArray(value)) return value.reduce((sum: number, item) => sum + sizeOf(item), 0);
    let size = 0;
    for (const key of Object.keys(value)) {
      size += sizeOf(key) + sizeOf((value as Record<string, unknown>)[key]);
    }
    return size;
  }
  switch (typeof value) {
    case 'string':
      return value.length * 2;
    case 'number':
      return 8;
    case 'boolean':
      return 4;
    default:
      return 0;
  }
}

/**
 * @summary Tells if any of the values is `null` or `undefined`.
 *
 * @example
 * Example 1: Checking key segments
 * ```ts
 * anyNil(platform, platformVersion, callingModule);
 * ```
 *
 * @example
 * Example 2: All set
 * ```ts
 * anyNil('a', 1, false); // false
 * ```
 *
 * @param {...unknown} values The values.
 * @returns {boolean} `true` when at least one value is `null` or `undefined`.
 *
 * @public
 */
export function anyNil(...values: unknown[]): boolean {
  return values.some(isNil);
}

/**
 * @summary Creates an {@linkcode IStorageEnvelope} and checks it.
 * @description Every value that Storage writes to a backend is wrapped in an envelope. The keys that are not given get their defaults (`schema_version` 1, `expires_at` null, `weight` 1). The result is a new object.
 * @example
 * Example 1: A value with its defaults
 * ```ts
 * createStorageEnvelope({ payload: '"dark"', written_at: 1, backend: 'memory' });
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * createStorageEnvelope({ payload: 'x', schema_version: 1, written_at: 1, expires_at: null, weight: 1, backend: 'disk' } as never); // throws ValidationError
 * ```
 * @template T The type of the data.
 * @param {Omit<IStorageEnvelope<T>, 'schema_version' | 'expires_at' | 'weight'> & Partial<Pick<IStorageEnvelope<T>, 'schema_version' | 'expires_at' | 'weight'>>} fields The keys of the value.
 * @returns {IStorageEnvelope<T>} The new value.
 * @throws {ValidationError} When a key has a wrong type or value.
 * @public
 */
export function createStorageEnvelope<T = unknown>(
  fields: Omit<IStorageEnvelope<T>, 'schema_version' | 'expires_at' | 'weight'> &
    Partial<Pick<IStorageEnvelope<T>, 'schema_version' | 'expires_at' | 'weight'>>,
): IStorageEnvelope<T> {
  const value = { schema_version: 1, expires_at: null, weight: 1, ...fields };
  assertStorageEnvelope(value);
  return value as IStorageEnvelope<T>;
}

/**
 * @summary Creates an {@linkcode IStorageChange} and checks it.
 * @description The coordinator sends each change to every tab through a channel. The keys that are not given get their defaults (`remote` false). The result is a new object.
 * @example
 * Example 1: A value with its defaults
 * ```ts
 * createStorageChange({ collection: 'cart', key: 'items', op: 'set' });
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * createStorageChange({ collection: 'cart', key: 'items', op: 'put', remote: false } as never); // throws ValidationError
 * ```
 * @param {Omit<IStorageChange, 'remote'> & Partial<Pick<IStorageChange, 'remote'>>} fields The keys of the value.
 * @returns {IStorageChange} The new value.
 * @throws {ValidationError} When a key has a wrong type or value.
 * @public
 */
export function createStorageChange(
  fields: Omit<IStorageChange, 'remote'> & Partial<Pick<IStorageChange, 'remote'>>,
): IStorageChange {
  const value = { remote: false, ...fields };
  assertStorageChange(value);
  return value as IStorageChange;
}

/**
 * @summary Creates an {@linkcode ICanonicalKeySegments} and checks it.
 * @description The segments make the canonical key that every backend stores. The keys that are not given get their defaults (`platform` 'browser', `platformVersion` 1). The result is a new object.
 * @example
 * Example 1: A value with its defaults
 * ```ts
 * createCanonicalKeySegments({ domain: 'shop', callingModule: 'cart', actualKey: 'items' });
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * createCanonicalKeySegments({ domain: 'shop', platform: 'tv', platformVersion: 1, callingModule: 'cart', actualKey: 'items' } as never); // throws ValidationError
 * ```
 * @param {Omit<ICanonicalKeySegments, 'platform' | 'platformVersion'> & Partial<Pick<ICanonicalKeySegments, 'platform' | 'platformVersion'>>} fields The keys of the value.
 * @returns {ICanonicalKeySegments} The new value.
 * @throws {ValidationError} When a key has a wrong type or value.
 * @public
 */
export function createCanonicalKeySegments(
  fields: Omit<ICanonicalKeySegments, 'platform' | 'platformVersion'> &
    Partial<Pick<ICanonicalKeySegments, 'platform' | 'platformVersion'>>,
): ICanonicalKeySegments {
  const value = { platform: 'browser', platformVersion: 1, ...fields };
  assertCanonicalKeySegments(value);
  return value as ICanonicalKeySegments;
}

/**
 * @summary Creates an {@linkcode IReadResult} and checks it.
 * @description The coordinator answers a read with it, across the port of its worker. The keys that are not given get their defaults (none). The result is a new object.
 * @example
 * Example 1: A value with its defaults
 * ```ts
 * createReadResult({ found: true, value: 'dark' });
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * createReadResult({ value: 'dark' } as never); // throws ValidationError
 * ```
 * @param {IReadResult} fields The keys of the value.
 * @returns {IReadResult} The new value.
 * @throws {ValidationError} When a key has a wrong type or value.
 * @public
 */
export function createReadResult(fields: IReadResult): IReadResult {
  const value = { ...fields };
  assertReadResult(value);
  return value as IReadResult;
}

/**
 * @summary Creates an {@linkcode IListResult} and checks it.
 * @description The coordinator answers a list request with it, across the port of its worker. The keys that are not given get their defaults (`corrupt` []). The result is a new object.
 * @example
 * Example 1: A value with its defaults
 * ```ts
 * createListResult({ entries: [{ key: 'a', value: 1 }] });
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * createListResult({ entries: [{ value: 1 }], corrupt: [] } as never); // throws ValidationError
 * ```
 * @param {Omit<IListResult, 'corrupt'> & Partial<Pick<IListResult, 'corrupt'>>} fields The keys of the value.
 * @returns {IListResult} The new value.
 * @throws {ValidationError} When a key has a wrong type or value.
 * @public
 */
export function createListResult(
  fields: Omit<IListResult, 'corrupt'> & Partial<Pick<IListResult, 'corrupt'>>,
): IListResult {
  const value = { corrupt: [], ...fields };
  assertListResult(value);
  return value as IListResult;
}

/**
 * @summary Creates an {@linkcode ICorruptEntry} and checks it.
 * @description Storage reports an entry that it cannot read back. The keys that are not given get their defaults (none). The result is a new object.
 * @example
 * Example 1: A value with its defaults
 * ```ts
 * createCorruptEntry({ collection: 'cart', key: 'items', reason: 'The HMAC does not match.' });
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * createCorruptEntry({ collection: 'cart', key: 'items' } as never); // throws ValidationError
 * ```
 * @param {ICorruptEntry} fields The keys of the value.
 * @returns {ICorruptEntry} The new value.
 * @throws {ValidationError} When a key has a wrong type or value.
 * @public
 */
export function createCorruptEntry(fields: ICorruptEntry): ICorruptEntry {
  const value = { ...fields };
  assertCorruptEntry(value);
  return value as ICorruptEntry;
}
