/**
 * @fileoverview
 * @summary The validators of `@webkrnl/settings`.
 * @author MathAid
 */
import { isOneOf } from '@webkrnl/core';

import { BANDWIDTH_MODES, SETTING_KINDS } from './settings.const';
import type { TBandwidthMode, TSettingKind } from './settings.types';

/**
 * @summary Tells if a value is a BCP 47 locale tag.
 * @param {unknown} value The value.
 * @returns {boolean} `true` for a valid tag.
 * @internal
 */
export function isLocale(value: unknown): boolean {
  if (typeof value !== 'string' || value === '') return false;
  try {
    return Intl.getCanonicalLocales(value).length === 1;
  } catch {
    return false;
  }
}

/**
 * @summary Tells whether a value is a bandwidth mode ({@linkcode TBandwidthMode}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isBandwidthMode('FULL'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isBandwidthMode('full'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TBandwidthMode}.
 * @public
 */
export function isBandwidthMode(value: unknown): value is TBandwidthMode {
  return isOneOf(BANDWIDTH_MODES, value);
}

/**
 * @summary Tells whether a value is a setting kind ({@linkcode TSettingKind}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isSettingKind('device'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isSettingKind('DEVICE'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TSettingKind}.
 * @public
 */
export function isSettingKind(value: unknown): value is TSettingKind {
  return isOneOf(SETTING_KINDS, value);
}
