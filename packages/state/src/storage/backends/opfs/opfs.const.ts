/**
 * @fileoverview
 * @summary The constants of `@webkrnl/backends` (opfs).
 * @author MathAid
 */

// ─────────────────────────────────────────────────────────────────────────────
// Manifest helpers
// ─────────────────────────────────────────────────────────────────────────────

/** Filename of the manifest inside the OPFS root directory. */
export const MANIFEST_FILENAME = '_manifest.json';

// ─────────────────────────────────────────────────────────────────────────────
// WAL helpers
// ─────────────────────────────────────────────────────────────────────────────

/** Filename of the WAL inside the OPFS root directory. */
export const WAL_FILENAME = '_wal.json';

/**
 * @summary Every opfs execution context.
 * @description The values of {@linkcode TOPFSExecutionContext}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isOPFSExecutionContext} to test a value.
 * @constant
 * @internal
 */
export const OPFS_EXECUTION_CONTEXTS = Object.freeze(['worker', 'main-thread'] as const);
