/**
 * @fileoverview
 * @summary The validators of `@webkrnl/storage`.
 * @author MathAid
 */
import { isOneOf } from '@webkrnl/core';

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
