/**
 * @fileoverview
 * @summary Validators of the Packet module: they test a value at run time.
 * @author MathAid
 */

import { isOneOf } from '../shared/shared.schema';

import { IMPORTANCES, LOG_LEVELS } from './packet.const';
import type { TImportance, TLogLevel } from './packet.types';

/**
 * @summary Tells whether a value is a packet importance ({@linkcode TImportance}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isImportance('HIGH'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isImportance('URGENT'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TImportance}.
 * @public
 */
export function isImportance(value: unknown): value is TImportance {
  return isOneOf(IMPORTANCES, value);
}

/**
 * @summary Tells whether a value is a log level ({@linkcode TLogLevel}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isLogLevel('WARN'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isLogLevel('VERBOSE'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TLogLevel}.
 * @public
 */
export function isLogLevel(value: unknown): value is TLogLevel {
  return isOneOf(LOG_LEVELS, value);
}
