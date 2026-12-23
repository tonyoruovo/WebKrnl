/**
 * @fileoverview
 * @summary The constructors of `@webkrnl/settings`.
 * @author MathAid
 */

import { assertSettingRecord } from './settings.schema';
import type { ISettingRecord } from './settings.types';

/**
 * @summary Creates an {@linkcode ISettingRecord} and checks it.
 * @description Settings saves each value with its time in Storage and syncs it to the other tabs. The keys that are not given get their defaults (none). The result is a new object.
 * @example
 * Example 1: A value with its defaults
 * ```ts
 * createSettingRecord({ key: 'theme', value: 'dark', timestamp: 1 });
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * createSettingRecord({ key: 'theme', value: 'dark' } as never); // throws ValidationError
 * ```
 * @param {ISettingRecord} fields The keys of the value.
 * @returns {ISettingRecord} The new value.
 * @throws {ValidationError} When a key has a wrong type or value.
 * @public
 */
export function createSettingRecord(fields: ISettingRecord): ISettingRecord {
  const value = { ...fields };
  assertSettingRecord(value);
  return value as ISettingRecord;
}
