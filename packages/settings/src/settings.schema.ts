/**
 * @fileoverview
 * @summary The validators of `@webkrnl/settings`.
 * @author MathAid
 */
import { isOneOf, ValidationError, isPOJO } from '@webkrnl/core';

import { BANDWIDTH_MODES, SETTING_KINDS } from './settings.const';
import type { TBandwidthMode, TSettingKind, ISettingRecord } from './settings.types';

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

/**
 * @summary Tells whether a value is an {@linkcode ISettingRecord}.
 * @description Settings saves each value with its time in Storage and syncs it to the other tabs. Check a value that comes from outside the program before you use it.
 * @example
 * Example 1: A valid value
 * ```ts
 * isSettingRecord(createSettingRecord({ key: 'theme', value: 'dark', timestamp: 1 })); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isSettingRecord({ key: 'theme', value: 'dark' }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode ISettingRecord}.
 * @public
 */
export function isSettingRecord(value: unknown): value is ISettingRecord {
  return (
    isPOJO(value) &&
    typeof value.key === 'string' &&
    value.key.length > 0 &&
    'value' in value &&
    typeof value.timestamp === 'number' &&
    Number.isFinite(value.timestamp) &&
    value.timestamp >= 0
  );
}

/**
 * @summary Throws when a value is not an {@linkcode ISettingRecord}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertSettingRecord(value); // value is now typed as ISettingRecord
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertSettingRecord({ key: 'theme', value: 'dark' }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode ISettingRecord}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode ISettingRecord}.
 * @public
 */
export function assertSettingRecord(value: unknown): asserts value is ISettingRecord {
  if (!isSettingRecord(value)) throw new ValidationError('ISettingRecord');
}
