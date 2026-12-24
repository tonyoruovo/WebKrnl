/**
 * @fileoverview
 * @summary The run-time checks of `@webkrnl/security`.
 * @author MathAid
 */
import { isOneOf, ValidationError, isPOJO } from '@webkrnl/core';

import { KEY_PURPOSES, HASH_ALGORITHMS, KEY_CHANGES } from './crypto.const';
import type {
  TKeyPurpose,
  THashAlgorithm,
  TKeyChange,
  IKeyMaterial,
  IKeyRecord,
  IKeysChanged,
} from './crypto.types';

/**
 * @summary Tells whether a value is a key purpose ({@linkcode TKeyPurpose}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isKeyPurpose('encrypt'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isKeyPurpose('ENCRYPT'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TKeyPurpose}.
 * @public
 */
export function isKeyPurpose(value: unknown): value is TKeyPurpose {
  return isOneOf(KEY_PURPOSES, value);
}

/**
 * @summary Tells whether a value is a hash algorithm ({@linkcode THashAlgorithm}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isHashAlgorithm('SHA-256'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isHashAlgorithm('sha-256'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode THashAlgorithm}.
 * @public
 */
export function isHashAlgorithm(value: unknown): value is THashAlgorithm {
  return isOneOf(HASH_ALGORITHMS, value);
}

/**
 * @summary Tells whether a value is a key change ({@linkcode TKeyChange}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isKeyChange('rotated'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isKeyChange('ROTATED'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TKeyChange}.
 * @public
 */
export function isKeyChange(value: unknown): value is TKeyChange {
  return isOneOf(KEY_CHANGES, value);
}

/**
 * @summary Tells whether a value is an {@linkcode IKeysChanged}.
 * @description It is the payload of the `crypto:keys-changed` broadcast, which Storage and the other tabs receive. Check a value that comes from outside the program before you use it.
 * @example
 * Example 1: A valid value
 * ```ts
 * isKeysChanged(createKeysChanged({ change: 'rotated', purpose: 'encrypt', keyId: 'k2' })); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isKeysChanged({ change: 'deleted', purpose: null, keyId: null }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode IKeysChanged}.
 * @public
 */
export function isKeysChanged(value: unknown): value is IKeysChanged {
  return (
    isPOJO(value) &&
    isKeyChange(value.change) &&
    (value.purpose === null || isKeyPurpose(value.purpose)) &&
    (value.keyId === null || typeof value.keyId === 'string')
  );
}

/**
 * @summary Throws when a value is not an {@linkcode IKeysChanged}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertKeysChanged(value); // value is now typed as IKeysChanged
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertKeysChanged({ change: 'deleted', purpose: null, keyId: null }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode IKeysChanged}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode IKeysChanged}.
 * @public
 */
export function assertKeysChanged(value: unknown): asserts value is IKeysChanged {
  if (!isKeysChanged(value)) throw new ValidationError('IKeysChanged');
}

/**
 * @summary Tells whether a value is an {@linkcode IKeyMaterial}.
 * @description A key server sends it to Crypto, as base64url text. Check a value that comes from outside the program before you use it.
 * @example
 * Example 1: A valid value
 * ```ts
 * isKeyMaterial(createKeyMaterial({ encrypt: 'a2V5' })); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isKeyMaterial({ hmac: 'a2V5' }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode IKeyMaterial}.
 * @public
 */
export function isKeyMaterial(value: unknown): value is IKeyMaterial {
  return (
    isPOJO(value) &&
    typeof value.encrypt === 'string' &&
    value.encrypt.length > 0 &&
    (value.hmac === undefined || (typeof value.hmac === 'string' && value.hmac.length > 0)) &&
    (value.previousEncrypt === undefined ||
      (Array.isArray(value.previousEncrypt) &&
        value.previousEncrypt.every((item) => typeof item === 'string')))
  );
}

/**
 * @summary Throws when a value is not an {@linkcode IKeyMaterial}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertKeyMaterial(value); // value is now typed as IKeyMaterial
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertKeyMaterial({ hmac: 'a2V5' }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode IKeyMaterial}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode IKeyMaterial}.
 * @public
 */
export function assertKeyMaterial(value: unknown): asserts value is IKeyMaterial {
  if (!isKeyMaterial(value)) throw new ValidationError('IKeyMaterial');
}

/**
 * @summary Tells whether a value is an {@linkcode IKeyRecord}.
 * @description The key store keeps each key as a record in IndexedDB. Check a value that comes from outside the program before you use it.
 * @example
 * Example 1: A valid value
 * ```ts
 * isKeyRecord(createKeyRecord(...)); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isKeyRecord({ id: 'k1', purpose: 'encrypt', key: 'raw', createdAt: 1, active: true, persisted: true }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode IKeyRecord}.
 * @public
 */
export function isKeyRecord(value: unknown): value is IKeyRecord {
  return (
    isPOJO(value) &&
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    isKeyPurpose(value.purpose) &&
    typeof CryptoKey !== 'undefined' &&
    value.key instanceof CryptoKey &&
    (value.publicKey === undefined ||
      (typeof CryptoKey !== 'undefined' && value.publicKey instanceof CryptoKey)) &&
    typeof value.createdAt === 'number' &&
    Number.isFinite(value.createdAt) &&
    value.createdAt >= 0 &&
    typeof value.active === 'boolean' &&
    typeof value.persisted === 'boolean'
  );
}

/**
 * @summary Throws when a value is not an {@linkcode IKeyRecord}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertKeyRecord(value); // value is now typed as IKeyRecord
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertKeyRecord({ id: 'k1', purpose: 'encrypt', key: 'raw', createdAt: 1, active: true, persisted: true }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode IKeyRecord}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode IKeyRecord}.
 * @public
 */
export function assertKeyRecord(value: unknown): asserts value is IKeyRecord {
  if (!isKeyRecord(value)) throw new ValidationError('IKeyRecord');
}
