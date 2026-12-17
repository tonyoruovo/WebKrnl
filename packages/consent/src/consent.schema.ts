/**
 * @fileoverview
 * @summary The validators of `@webkrnl/consent`.
 * @author MathAid
 */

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
