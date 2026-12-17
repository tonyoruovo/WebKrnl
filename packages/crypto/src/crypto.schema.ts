/**
 * @fileoverview
 * @summary The run-time checks of `@webkrnl/crypto`.
 * @author MathAid
 */
import { isOneOf } from '@webkrnl/core';

import { KEY_PURPOSES, HASH_ALGORITHMS, KEY_CHANGES } from './crypto.const';
import type { TKeyPurpose, THashAlgorithm, TKeyChange } from './crypto.types';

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
