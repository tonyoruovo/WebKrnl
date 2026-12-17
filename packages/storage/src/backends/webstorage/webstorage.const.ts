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
