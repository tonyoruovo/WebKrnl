/**
 * @fileoverview
 * @summary The constants of `@webkrnl/backends` (idb).
 * @author MathAid
 */

// ─────────────────────────────────────────────────────────────────────────────
// Schema / open helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * @summary Open (or create / upgrade) the IndexedDB database and return the
 * `IDBDatabase` handle.
 *
 * @description
 * Wraps `indexedDB.open(dbName, version)` in a Promise, handling all three
 * lifecycle events:
 *
 * - `onupgradeneeded` — called when the database is created for the first time
 *   or when `version` is higher than the stored version. Creates the `entries`
 *   object store with the `key` keyPath and the two indexes:
 *   - `by_expires_at` (non-unique, non-multi-entry): enables `IDBKeyRange`-based
 *     TTL sweeps (`expires_at < Date.now()`).
 *   - `by_weight` (non-unique): enables ascending-weight cursor for eviction
 *     candidate collection.
 *
 * - `onsuccess` — resolves with the `IDBDatabase` handle.
 * - `onerror` — rejects with the `DOMException` from the request.
 *
 * The database schema is intentionally kept at version `1` for the lifetime of
 * this subsystem's current design. A future breaking schema change (e.g., adding
 * a new index) would increment `DB_VERSION` and add a migration branch inside
 * `onupgradeneeded`.
 *
 * @param dbName    - Database name, passed to `indexedDB.open()`.
 * @param storeName - Object store name, created inside `onupgradeneeded`.
 * @returns Promise resolving to the open `IDBDatabase`.
 *
 * @throws {DOMException} If `indexedDB.open()` fails (e.g., security restrictions
 *   in a sandboxed iframe, or Firefox private mode with `dom.indexedDB.enabled = false`).
 *
 * @example
 * ```ts
 * const db = await openDatabase('storage', 'entries')
 * const tx = db.transaction(['entries'], 'readwrite')
 * ```
 *
 * @see {@link https://developer.mozilla.org/en-US/docs/Web/API/IDBFactory/open | MDN: IDBFactory.open}
 */
export const DB_VERSION = 1;

/**
 * @summary The highest UTF-16 code unit. A key range from `prefix` to `prefix + KEY_RANGE_END` holds every key that starts with `prefix`.
 * @constant
 * @internal
 */
export const KEY_RANGE_END = '\uffff';
