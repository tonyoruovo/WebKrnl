/**
 * @fileoverview
 * @summary The constructors of `@webkrnl/security`.
 * @author MathAid
 */

import { assertKeyMaterial, assertKeyRecord, assertKeysChanged } from './crypto.schema';
import type { IKeyMaterial, IKeyRecord, IKeysChanged } from './crypto.types';

/**
 * @summary Creates an {@linkcode IKeysChanged} and checks it.
 * @description It is the payload of the `crypto:keys-changed` broadcast, which Storage and the other tabs receive. The keys that are not given get their defaults (`purpose` null, `keyId` null). The result is a new object.
 * @example
 * Example 1: A value with its defaults
 * ```ts
 * createKeysChanged({ change: 'rotated', purpose: 'encrypt', keyId: 'k2' });
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * createKeysChanged({ change: 'deleted', purpose: null, keyId: null } as never); // throws ValidationError
 * ```
 * @param {Omit<IKeysChanged, 'purpose' | 'keyId'> & Partial<Pick<IKeysChanged, 'purpose' | 'keyId'>>} fields The keys of the value.
 * @returns {IKeysChanged} The new value.
 * @throws {ValidationError} When a key has a wrong type or value.
 * @public
 */
export function createKeysChanged(
  fields: Omit<IKeysChanged, 'purpose' | 'keyId'> &
    Partial<Pick<IKeysChanged, 'purpose' | 'keyId'>>,
): IKeysChanged {
  const value = { purpose: null, keyId: null, ...fields };
  assertKeysChanged(value);
  return value as IKeysChanged;
}

/**
 * @summary Creates an {@linkcode IKeyMaterial} and checks it.
 * @description A key server sends it to Crypto, as base64url text. The keys that are not given get their defaults (none). The result is a new object.
 * @example
 * Example 1: A value with its defaults
 * ```ts
 * createKeyMaterial({ encrypt: 'a2V5' });
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * createKeyMaterial({ hmac: 'a2V5' } as never); // throws ValidationError
 * ```
 * @param {IKeyMaterial} fields The keys of the value.
 * @returns {IKeyMaterial} The new value.
 * @throws {ValidationError} When a key has a wrong type or value.
 * @public
 */
export function createKeyMaterial(fields: IKeyMaterial): IKeyMaterial {
  const value = { ...fields };
  assertKeyMaterial(value);
  return value as IKeyMaterial;
}

/**
 * @summary Creates an {@linkcode IKeyRecord} and checks it.
 * @description The key store keeps each key as a record in IndexedDB. The keys that are not given get their defaults (`active` true, `persisted` true). The result is a new object.
 * @example
 * Example 1: A value with its defaults
 * ```ts
 * createKeyRecord({ ... });
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * createKeyRecord({ id: 'k1', purpose: 'encrypt', key: 'raw', createdAt: 1, active: true, persisted: true } as never); // throws ValidationError
 * ```
 * @param {Omit<IKeyRecord, 'active' | 'persisted'> & Partial<Pick<IKeyRecord, 'active' | 'persisted'>>} fields The keys of the value.
 * @returns {IKeyRecord} The new value.
 * @throws {ValidationError} When a key has a wrong type or value.
 * @public
 */
export function createKeyRecord(
  fields: Omit<IKeyRecord, 'active' | 'persisted'> &
    Partial<Pick<IKeyRecord, 'active' | 'persisted'>>,
): IKeyRecord {
  const value = { active: true, persisted: true, ...fields };
  assertKeyRecord(value);
  return value as IKeyRecord;
}
