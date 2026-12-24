/**
 * @fileoverview
 * @module @webkrnl/security
 * @summary The public API of `@webkrnl/security`.
 * @description
 * Re-exports the Consent subsystem ({@linkcode createConsent}), the grant
 * rule it applies ({@linkcode isConsentGranted}), its event and category
 * constants, and its types.
 *
 * ```text
 *   @webkrnl/security
 *   +-- createConsent      the subsystem: id 'consent', featurized, Window scope
 *   +-- isConsentGranted   necessary always; otherwise granted under the current policy
 *   +-- CONSENT_CHANGED    'consent:changed', broadcast with every change
 *   +-- CONSENT_SYNC, CONSENT_STATE, mergeConsentRecords   sharing decisions between tabs
 *   +-- NECESSARY, DEFAULT_CATEGORIES
 *   +-- types              IConsentControl, IConsentData, IConsentRecord, TConsentChange, IConsentOptions
 *   ```
 *
 * @example
 * Registering it
 * ```ts
 * import { createConsent } from '@webkrnl/security';
 *
 * const kernel = new Kernel([...centralized, createConsent({ policyVersion: 2 })], { persistence });
 * ```
 *
 * @example
 * Gating on it
 * ```ts
 * import type { IConsentControl } from '@webkrnl/security';
 *
 * ctx.dependency<IConsentControl>('consent')?.commands.isGranted('analytics');
 * ```
 *
 * @author MathAid
 */

export {
  CONSENT_CHANGED,
  CONSENT_ID,
  CONSENT_STATE,
  CONSENT_SYNC,
  NECESSARY,
} from './consent.const';
export { isConsentGranted, isConsentRecord, assertConsentRecord } from './consent.schema';
export { DEFAULT_CATEGORIES, createConsent, mergeConsentRecords } from './consent';
export type {
  TConsentChange,
  IConsentControl,
  IConsentData,
  IConsentOptions,
  IConsentRecord,
} from './consent.types';
export { ConsentCategoryError } from './consent.error';
export { createConsentRecord } from './consent.utils';
