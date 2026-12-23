/**
 * @fileoverview
 * @summary The validators of `@webkrnl/storage`.
 * @author MathAid
 */

import { ValidationError, isPOJO } from '@webkrnl/core';

import { isBackendKind } from '../../storage.schema';

import type { IDBRecord } from './idb.types';

/**
 * @summary Tells whether a value is an {@linkcode IDBRecord}.
 * @description The IndexedDB backend keeps each entry as one record of its object store. Check a value that comes from outside the program before you use it.
 * @example
 * Example 1: A valid value
 * ```ts
 * isDBRecord(createDBRecord({ key: 'shop:browser:1:cart:items', payload: '[]', written_at: 1 })); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isDBRecord({ key: '', payload: '[]', schema_version: 1, written_at: 1, expires_at: null, weight: 1, backend: 'indexeddb' }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode IDBRecord}.
 * @public
 */
export function isDBRecord(value: unknown): value is IDBRecord {
  return (
    isPOJO(value) &&
    typeof value.key === 'string' &&
    value.key.length > 0 &&
    typeof value.payload === 'string' &&
    Number.isInteger(value.schema_version) &&
    (value.schema_version as number) >= 0 &&
    typeof value.written_at === 'number' &&
    Number.isFinite(value.written_at) &&
    value.written_at >= 0 &&
    (value.expires_at === null ||
      (typeof value.expires_at === 'number' && Number.isFinite(value.expires_at))) &&
    typeof value.weight === 'number' &&
    Number.isFinite(value.weight) &&
    isBackendKind(value.backend) &&
    (value.integrity === undefined || typeof value.integrity === 'string')
  );
}

/**
 * @summary Throws when a value is not an {@linkcode IDBRecord}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertDBRecord(value); // value is now typed as IDBRecord
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertDBRecord({ key: '', payload: '[]', schema_version: 1, written_at: 1, expires_at: null, weight: 1, backend: 'indexeddb' }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode IDBRecord}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode IDBRecord}.
 * @public
 */
export function assertDBRecord(value: unknown): asserts value is IDBRecord {
  if (!isDBRecord(value)) throw new ValidationError('IDBRecord');
}
