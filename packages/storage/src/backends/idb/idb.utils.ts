/**
 * @fileoverview
 * @summary The constructors of `@webkrnl/storage`.
 * @author MathAid
 */

import { assertDBRecord } from './idb.schema';
import type { IDBRecord } from './idb.types';

/**
 * @summary Creates an {@linkcode IDBRecord} and checks it.
 * @description The IndexedDB backend keeps each entry as one record of its object store. The keys that are not given get their defaults (`schema_version` 1, `expires_at` null, `weight` 1, `backend` 'indexeddb'). The result is a new object.
 * @example
 * Example 1: A value with its defaults
 * ```ts
 * createDBRecord({ key: 'shop:browser:1:cart:items', payload: '[]', written_at: 1 });
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * createDBRecord({ key: '', payload: '[]', schema_version: 1, written_at: 1, expires_at: null, weight: 1, backend: 'indexeddb' } as never); // throws ValidationError
 * ```
 * @param {Omit<IDBRecord, 'schema_version' | 'expires_at' | 'weight' | 'backend'> & Partial<Pick<IDBRecord, 'schema_version' | 'expires_at' | 'weight' | 'backend'>>} fields The keys of the value.
 * @returns {IDBRecord} The new value.
 * @throws {ValidationError} When a key has a wrong type or value.
 * @public
 */
export function createDBRecord(
  fields: Omit<IDBRecord, 'schema_version' | 'expires_at' | 'weight' | 'backend'> &
    Partial<Pick<IDBRecord, 'schema_version' | 'expires_at' | 'weight' | 'backend'>>,
): IDBRecord {
  const value = { schema_version: 1, expires_at: null, weight: 1, backend: 'indexeddb', ...fields };
  assertDBRecord(value);
  return value as IDBRecord;
}
