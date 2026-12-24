/**
 * @fileoverview
 * @summary The validators of `@webkrnl/security`.
 * @author MathAid
 */

import { ValidationError, isPOJO } from '@webkrnl/core';

import { NECESSARY } from './consent.const';
import type { IConsentRecord } from './consent.types';

/**
 * @summary Whether a category is granted, given the records and the current policy version.
 *
 * @description
 * The rule every consent check uses: `necessary` always; otherwise a record
 * that is granted and was made under `policyVersion`. Exported so code
 * holding a copy of the records (a server, a worker) applies the same rule.
 *
 * @example
 * Example 1: A stale grant
 * ```ts
 * isConsentGranted({ analytics: { category: 'analytics', granted: true, timestamp: 0, policyVersion: 1 } }, 'analytics', 2); // false
 * ```
 *
 * @example
 * Example 2: Necessary
 * ```ts
 * isConsentGranted({}, 'necessary', 1); // true
 * ```
 *
 * @param {Readonly<Record<string, IConsentRecord>>} records The decisions.
 * @param {string} category The category.
 * @param {number} policyVersion The current policy version.
 * @returns {boolean} Whether it is granted.
 *
 * @public
 */
export function isConsentGranted(
  records: Readonly<Record<string, IConsentRecord>>,
  category: string,
  policyVersion: number,
): boolean {
  if (category === NECESSARY) return true;
  const record = records[category];
  return record !== undefined && record.granted && record.policyVersion === policyVersion;
}

/**
 * @summary Tells whether a value is an {@linkcode IConsentRecord}.
 * @description Consent saves the record of each decision in Storage. Check a value that comes from outside the program before you use it.
 * @example
 * Example 1: A valid value
 * ```ts
 * isConsentRecord(createConsentRecord({ category: 'analytics', granted: true, timestamp: 1 })); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isConsentRecord({ category: 'analytics', granted: 'yes', timestamp: 1, policyVersion: 1 }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode IConsentRecord}.
 * @public
 */
export function isConsentRecord(value: unknown): value is IConsentRecord {
  return (
    isPOJO(value) &&
    typeof value.category === 'string' &&
    value.category.length > 0 &&
    typeof value.granted === 'boolean' &&
    typeof value.timestamp === 'number' &&
    Number.isFinite(value.timestamp) &&
    value.timestamp >= 0 &&
    Number.isInteger(value.policyVersion) &&
    (value.policyVersion as number) >= 0
  );
}

/**
 * @summary Throws when a value is not an {@linkcode IConsentRecord}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertConsentRecord(value); // value is now typed as IConsentRecord
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertConsentRecord({ category: 'analytics', granted: 'yes', timestamp: 1, policyVersion: 1 }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode IConsentRecord}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode IConsentRecord}.
 * @public
 */
export function assertConsentRecord(value: unknown): asserts value is IConsentRecord {
  if (!isConsentRecord(value)) throw new ValidationError('IConsentRecord');
}
