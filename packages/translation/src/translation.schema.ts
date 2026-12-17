/**
 * @fileoverview
 * @summary The run-time checks of `@webkrnl/translation`.
 * @author MathAid
 */
import { isOneOf } from '@webkrnl/core';

import { DATE_NODE_TYPES, TEXT_DIRECTIONS, CURRENCY_DISPLAYS } from './translation.const';
import type { TDateNodeType, TTextDirection, TCurrencyDisplay } from './translation.types';

/**
 * @summary Tells whether a value is a date node type ({@linkcode TDateNodeType}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isDateNodeType('date'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isDateNodeType('DATE'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TDateNodeType}.
 * @public
 */
export function isDateNodeType(value: unknown): value is TDateNodeType {
  return isOneOf(DATE_NODE_TYPES, value);
}

/**
 * @summary Tells whether a value is a text direction ({@linkcode TTextDirection}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isTextDirection('ltr'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isTextDirection('LTR'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TTextDirection}.
 * @public
 */
export function isTextDirection(value: unknown): value is TTextDirection {
  return isOneOf(TEXT_DIRECTIONS, value);
}

/**
 * @summary Tells whether a value is a currency display ({@linkcode TCurrencyDisplay}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isCurrencyDisplay('symbol'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isCurrencyDisplay('SYMBOL'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TCurrencyDisplay}.
 * @public
 */
export function isCurrencyDisplay(value: unknown): value is TCurrencyDisplay {
  return isOneOf(CURRENCY_DISPLAYS, value);
}
