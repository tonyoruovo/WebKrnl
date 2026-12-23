/**
 * @fileoverview
 * @summary The validators of `@webkrnl/storage`.
 * @author MathAid
 */
import { isOneOf, ValidationError, isPOJO } from '@webkrnl/core';

import {
  KEY_CHECKS,
  UNDERLYING_PLATFORMS,
  BACKEND_KINDS,
  TRANSACTION_STRENGTHS,
  EVICTION_POLICIES,
  TRANSACTION_OP_KINDS,
  STORAGE_CHANGE_OPS,
  STATE_STORE_KINDS,
  QUOTA_LEVELS,
} from './storage.const';
import type {
  TKeyCheck,
  TUnderlyingPlatform,
  TBackendKind,
  TTransactionStrength,
  TEvictionPolicy,
  TTransactionOpKind,
  TStorageChangeOp,
  TStateStoreKind,
  TQuotaLevel,
  ICanonicalKeySegments,
  ICorruptEntry,
  IListResult,
  IReadResult,
  IStorageChange,
  IStorageEnvelope,
} from './storage.types';

/**
 * @summary Tells if a value is `null` or `undefined`.
 *
 * @example
 * Example 1: A missing segment
 * ```ts
 * isNil(segments.domain); // true when the domain is not set
 * ```
 *
 * @example
 * Example 2: A zero is not nil
 * ```ts
 * isNil(0); // false
 * ```
 *
 * @param {unknown} value Any value.
 * @returns {boolean} `true` for `null` and `undefined`.
 *
 * @public
 */
export function isNil(value: unknown): value is null | undefined {
  return value === null || value === undefined;
}

/**
 * @summary Tells whether a value is a key check ({@linkcode TKeyCheck}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isKeyCheck('match'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isKeyCheck('MATCH'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TKeyCheck}.
 * @public
 */
export function isKeyCheck(value: unknown): value is TKeyCheck {
  return isOneOf(KEY_CHECKS, value);
}

/**
 * @summary Tells whether a value is an underlying platform ({@linkcode TUnderlyingPlatform}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isUnderlyingPlatform('android'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isUnderlyingPlatform('ANDROID'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TUnderlyingPlatform}.
 * @public
 */
export function isUnderlyingPlatform(value: unknown): value is TUnderlyingPlatform {
  return isOneOf(UNDERLYING_PLATFORMS, value);
}

/**
 * @summary Tells whether a value is a backend kind ({@linkcode TBackendKind}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isBackendKind('indexeddb'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isBackendKind('INDEXEDDB'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TBackendKind}.
 * @public
 */
export function isBackendKind(value: unknown): value is TBackendKind {
  return isOneOf(BACKEND_KINDS, value);
}

/**
 * @summary Tells whether a value is a transaction strength ({@linkcode TTransactionStrength}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isTransactionStrength('serializable'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isTransactionStrength('SERIALIZABLE'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TTransactionStrength}.
 * @public
 */
export function isTransactionStrength(value: unknown): value is TTransactionStrength {
  return isOneOf(TRANSACTION_STRENGTHS, value);
}

/**
 * @summary Tells whether a value is an eviction policy ({@linkcode TEvictionPolicy}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isEvictionPolicy('lru'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isEvictionPolicy('LRU'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TEvictionPolicy}.
 * @public
 */
export function isEvictionPolicy(value: unknown): value is TEvictionPolicy {
  return isOneOf(EVICTION_POLICIES, value);
}

/**
 * @summary Tells whether a value is a transaction op kind ({@linkcode TTransactionOpKind}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isTransactionOpKind('write'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isTransactionOpKind('WRITE'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TTransactionOpKind}.
 * @public
 */
export function isTransactionOpKind(value: unknown): value is TTransactionOpKind {
  return isOneOf(TRANSACTION_OP_KINDS, value);
}

/**
 * @summary Tells whether a value is a storage change op ({@linkcode TStorageChangeOp}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isStorageChangeOp('set'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isStorageChangeOp('SET'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TStorageChangeOp}.
 * @public
 */
export function isStorageChangeOp(value: unknown): value is TStorageChangeOp {
  return isOneOf(STORAGE_CHANGE_OPS, value);
}

/**
 * @summary Tells whether a value is a state store kind ({@linkcode TStateStoreKind}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isStateStoreKind('indexeddb'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isStateStoreKind('INDEXEDDB'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TStateStoreKind}.
 * @public
 */
export function isStateStoreKind(value: unknown): value is TStateStoreKind {
  return isOneOf(STATE_STORE_KINDS, value);
}

/**
 * @summary Tells whether a value is a quota level ({@linkcode TQuotaLevel}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isQuotaLevel('warning'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isQuotaLevel('WARNING'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TQuotaLevel}.
 * @public
 */
export function isQuotaLevel(value: unknown): value is TQuotaLevel {
  return isOneOf(QUOTA_LEVELS, value);
}

/**
 * @summary Tells whether a value is an {@linkcode IStorageEnvelope}.
 * @description Every value that Storage writes to a backend is wrapped in an envelope. Check a value that comes from outside the program before you use it.
 * @example
 * Example 1: A valid value
 * ```ts
 * isStorageEnvelope(createStorageEnvelope({ payload: '"dark"', written_at: 1, backend: 'memory' })); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isStorageEnvelope({ payload: 'x', schema_version: 1, written_at: 1, expires_at: null, weight: 1, backend: 'disk' }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode IStorageEnvelope}.
 * @public
 */
export function isStorageEnvelope(value: unknown): value is IStorageEnvelope {
  return (
    isPOJO(value) &&
    'payload' in value &&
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
 * @summary Throws when a value is not an {@linkcode IStorageEnvelope}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertStorageEnvelope(value); // value is now typed as IStorageEnvelope
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertStorageEnvelope({ payload: 'x', schema_version: 1, written_at: 1, expires_at: null, weight: 1, backend: 'disk' }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode IStorageEnvelope}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode IStorageEnvelope}.
 * @public
 */
export function assertStorageEnvelope(value: unknown): asserts value is IStorageEnvelope {
  if (!isStorageEnvelope(value)) throw new ValidationError('IStorageEnvelope');
}

/**
 * @summary Tells whether a value is an {@linkcode IStorageChange}.
 * @description The coordinator sends each change to every tab through a channel. Check a value that comes from outside the program before you use it.
 * @example
 * Example 1: A valid value
 * ```ts
 * isStorageChange(createStorageChange({ collection: 'cart', key: 'items', op: 'set' })); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isStorageChange({ collection: 'cart', key: 'items', op: 'put', remote: false }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode IStorageChange}.
 * @public
 */
export function isStorageChange(value: unknown): value is IStorageChange {
  return (
    isPOJO(value) &&
    (value.collection === null || typeof value.collection === 'string') &&
    (value.key === null || typeof value.key === 'string') &&
    isStorageChangeOp(value.op) &&
    typeof value.remote === 'boolean'
  );
}

/**
 * @summary Throws when a value is not an {@linkcode IStorageChange}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertStorageChange(value); // value is now typed as IStorageChange
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertStorageChange({ collection: 'cart', key: 'items', op: 'put', remote: false }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode IStorageChange}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode IStorageChange}.
 * @public
 */
export function assertStorageChange(value: unknown): asserts value is IStorageChange {
  if (!isStorageChange(value)) throw new ValidationError('IStorageChange');
}

/**
 * @summary Tells whether a value is an {@linkcode ICanonicalKeySegments}.
 * @description The segments make the canonical key that every backend stores. Check a value that comes from outside the program before you use it.
 * @example
 * Example 1: A valid value
 * ```ts
 * isCanonicalKeySegments(createCanonicalKeySegments({ domain: 'shop', callingModule: 'cart', actualKey: 'items' })); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isCanonicalKeySegments({ domain: 'shop', platform: 'tv', platformVersion: 1, callingModule: 'cart', actualKey: 'items' }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode ICanonicalKeySegments}.
 * @public
 */
export function isCanonicalKeySegments(value: unknown): value is ICanonicalKeySegments {
  return (
    isPOJO(value) &&
    typeof value.domain === 'string' &&
    value.domain.length > 0 &&
    isUnderlyingPlatform(value.platform) &&
    Number.isInteger(value.platformVersion) &&
    (value.platformVersion as number) >= 0 &&
    typeof value.callingModule === 'string' &&
    value.callingModule.length > 0 &&
    typeof value.actualKey === 'string' &&
    value.actualKey.length > 0
  );
}

/**
 * @summary Throws when a value is not an {@linkcode ICanonicalKeySegments}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertCanonicalKeySegments(value); // value is now typed as ICanonicalKeySegments
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertCanonicalKeySegments({ domain: 'shop', platform: 'tv', platformVersion: 1, callingModule: 'cart', actualKey: 'items' }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode ICanonicalKeySegments}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode ICanonicalKeySegments}.
 * @public
 */
export function assertCanonicalKeySegments(value: unknown): asserts value is ICanonicalKeySegments {
  if (!isCanonicalKeySegments(value)) throw new ValidationError('ICanonicalKeySegments');
}

/**
 * @summary Tells whether a value is an {@linkcode IReadResult}.
 * @description The coordinator answers a read with it, across the port of its worker. Check a value that comes from outside the program before you use it.
 * @example
 * Example 1: A valid value
 * ```ts
 * isReadResult(createReadResult({ found: true, value: 'dark' })); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isReadResult({ value: 'dark' }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode IReadResult}.
 * @public
 */
export function isReadResult(value: unknown): value is IReadResult {
  return (
    isPOJO(value) &&
    typeof value.found === 'boolean' &&
    (value.value === undefined || true) &&
    (value.corrupt === undefined || typeof value.corrupt === 'string')
  );
}

/**
 * @summary Throws when a value is not an {@linkcode IReadResult}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertReadResult(value); // value is now typed as IReadResult
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertReadResult({ value: 'dark' }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode IReadResult}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode IReadResult}.
 * @public
 */
export function assertReadResult(value: unknown): asserts value is IReadResult {
  if (!isReadResult(value)) throw new ValidationError('IReadResult');
}

/**
 * @summary Tells whether a value is an {@linkcode IListResult}.
 * @description The coordinator answers a list request with it, across the port of its worker. Check a value that comes from outside the program before you use it.
 * @example
 * Example 1: A valid value
 * ```ts
 * isListResult(createListResult({ entries: [{ key: 'a', value: 1 }] })); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isListResult({ entries: [{ value: 1 }], corrupt: [] }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode IListResult}.
 * @public
 */
export function isListResult(value: unknown): value is IListResult {
  return (
    isPOJO(value) &&
    Array.isArray(value.entries) &&
    value.entries.every((item) => isPOJO(item) && typeof item.key === 'string') &&
    Array.isArray(value.corrupt) &&
    value.corrupt.every((item) => typeof item === 'string')
  );
}

/**
 * @summary Throws when a value is not an {@linkcode IListResult}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertListResult(value); // value is now typed as IListResult
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertListResult({ entries: [{ value: 1 }], corrupt: [] }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode IListResult}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode IListResult}.
 * @public
 */
export function assertListResult(value: unknown): asserts value is IListResult {
  if (!isListResult(value)) throw new ValidationError('IListResult');
}

/**
 * @summary Tells whether a value is an {@linkcode ICorruptEntry}.
 * @description Storage reports an entry that it cannot read back. Check a value that comes from outside the program before you use it.
 * @example
 * Example 1: A valid value
 * ```ts
 * isCorruptEntry(createCorruptEntry({ collection: 'cart', key: 'items', reason: 'The HMAC does not match.' })); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isCorruptEntry({ collection: 'cart', key: 'items' }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode ICorruptEntry}.
 * @public
 */
export function isCorruptEntry(value: unknown): value is ICorruptEntry {
  return (
    isPOJO(value) &&
    typeof value.collection === 'string' &&
    value.collection.length > 0 &&
    typeof value.key === 'string' &&
    value.key.length > 0 &&
    typeof value.reason === 'string' &&
    value.reason.length > 0
  );
}

/**
 * @summary Throws when a value is not an {@linkcode ICorruptEntry}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertCorruptEntry(value); // value is now typed as ICorruptEntry
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertCorruptEntry({ collection: 'cart', key: 'items' }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode ICorruptEntry}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode ICorruptEntry}.
 * @public
 */
export function assertCorruptEntry(value: unknown): asserts value is ICorruptEntry {
  if (!isCorruptEntry(value)) throw new ValidationError('ICorruptEntry');
}
