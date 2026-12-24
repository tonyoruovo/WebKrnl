/**
 * @fileoverview
 * @summary The constants of `@webkrnl/backends` (webstorage).
 * @author MathAid
 */

// ─────────────────────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────────────────────

/**
 * @summary Default key prefix applied to every storage key written by this backend.
 * @internal
 */
export const DEFAULT_PREFIX = '__storage__';

/**
 * @summary Approximate byte overhead per entry beyond the payload itself.
 * Accounts for the envelope JSON structure (metadata fields).
 * Used as a minimum floor when estimating bytes to free during recovery.
 * @internal
 */
export const ENTRY_OVERHEAD_BYTES = 256;

/**
 * @summary Every web storage kind.
 * @description The values of {@linkcode TWebStorageKind}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isWebStorageKind} to test a value.
 * @constant
 * @internal
 */
export const WEB_STORAGE_KINDS = Object.freeze(['localstorage', 'sessionstorage'] as const);

/**
 * @summary Every quota recovery policy.
 * @description The values of {@linkcode TQuotaRecoveryPolicy}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isQuotaRecoveryPolicy} to test a value.
 * @constant
 * @internal
 */
export const QUOTA_RECOVERY_POLICIES = Object.freeze(['ttl-then-lru', 'none'] as const);
