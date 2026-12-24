/**
 * @fileoverview
 * @summary The constructors of `@webkrnl/security`.
 * @author MathAid
 */

import { assertConsentRecord } from './consent.schema';
import type { IConsentRecord } from './consent.types';

/**
 * @summary Creates an {@linkcode IConsentRecord} and checks it.
 * @description Consent saves the record of each decision in Storage. The keys that are not given get their defaults (`policyVersion` 1). The result is a new object.
 * @example
 * Example 1: A value with its defaults
 * ```ts
 * createConsentRecord({ category: 'analytics', granted: true, timestamp: 1 });
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * createConsentRecord({ category: 'analytics', granted: 'yes', timestamp: 1, policyVersion: 1 } as never); // throws ValidationError
 * ```
 * @param {Omit<IConsentRecord, 'policyVersion'> & Partial<Pick<IConsentRecord, 'policyVersion'>>} fields The keys of the value.
 * @returns {IConsentRecord} The new value.
 * @throws {ValidationError} When a key has a wrong type or value.
 * @public
 */
export function createConsentRecord(
  fields: Omit<IConsentRecord, 'policyVersion'> & Partial<Pick<IConsentRecord, 'policyVersion'>>,
): IConsentRecord {
  const value = { policyVersion: 1, ...fields };
  assertConsentRecord(value);
  return value as IConsentRecord;
}
