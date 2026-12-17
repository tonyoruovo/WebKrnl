/**
 * @fileoverview
 * @summary The run-time checks of `@webkrnl/storage`.
 * @author MathAid
 */
import { isOneOf } from '@webkrnl/core';

import { WEB_STORAGE_KINDS } from './webstorage.const';
import type { TWebStorageKind } from './webstorage.types';

/**
 * @summary Tells whether a value is a web storage kind ({@linkcode TWebStorageKind}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isWebStorageKind('localstorage'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isWebStorageKind('LOCALSTORAGE'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TWebStorageKind}.
 * @public
 */
export function isWebStorageKind(value: unknown): value is TWebStorageKind {
  return isOneOf(WEB_STORAGE_KINDS, value);
}
