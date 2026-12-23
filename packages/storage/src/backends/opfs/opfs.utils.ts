/**
 * @fileoverview OPFS backend pure helpers.
 *
 * ## Overview
 * Pure helper functions for the OPFS backend, without I/O. The file system
 * calls (the manifest, the WAL and the data files) are in `opfs.io.ts`
 * (conventions, C-09). Grouped into three concerns:
 *
 * 1. **Paths** - derive file paths from canonical keys.
 * 2. **Base64 helpers** - encode/decode payload bytes for WAL JSON serialization.
 * 3. **Text helpers** - encode/decode strings as UTF-8 bytes.
 *
 * ## Why helpers are separated from the backend class
 * {@link OPFSBackend} already carries the complexity of lifecycle management,
 * transaction coordination, eviction, and quota. Extracting pure filesystem
 * operations into this module keeps each unit small, independently testable,
 * and free of `this` binding issues.
 *
 * Every function in this module is stateless and pure with respect to the
 * in-memory manifest - callers (i.e., OPFSBackend) are responsible for
 * updating the manifest after calling helpers.
 */

import { CanonicalKeyError } from '../../storage.error';
import type { TCanonicalKey } from '../../storage.types';

import { assertManifestEntry } from './opfs.schema';
import type { IManifestEntry } from './opfs.types';

// ─────────────────────────────────────────────────────────────────────────────
// Data file helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Derive a stable OPFS-relative file path from a canonical storage key.
 *
 * @remarks
 * ### Mapping rule
 * The first four colon-delimited segments of the canonical key become a
 * directory hierarchy. The `actualKey` (everything after the 4th colon) is
 * percent-encoded to make colons filesystem-safe, then used as the filename.
 *
 * ```
 * "myapp:chrome:130:auth:user-session"
 *                              ↓
 * "myapp/chrome/130/auth/user-session"
 *
 * "myapp:chrome:130:prefs:theme:dark"   (actualKey contains a colon)
 *                              ↓
 * "myapp/chrome/130/prefs/theme%3Adark"
 * ```
 *
 * ### Why a hierarchy
 * Storing all files in a flat directory makes `query()` with prefix
 * filtering degrade to O(n) directory traversal. The hierarchy means a
 * prefix like `"myapp:chrome:130:auth:"` maps naturally to the directory
 * `myapp/chrome/130/auth/`, which can be listed directly.
 *
 * @param key - A valid canonical key string.
 * @returns   The OPFS-relative path (no leading slash).
 * @throws    If `key` has fewer than 5 colon-delimited segments.
 */
export function keyToFilePath(key: TCanonicalKey): string {
  const parts = key.split(':');
  if (parts.length < 5) {
    throw new CanonicalKeyError(
      `[OPFS] Cannot derive file path from malformed canonical key: "${key}"`,
    );
  }
  const [domain, platform, version, module, ...rest] = parts;
  // actualKey may contain colons - percent-encode them for filesystem safety
  const encodedActual = rest.join(':').replace(/:/g, '%3A');
  return [domain, platform, version, module, encodedActual].join('/');
}

// ─────────────────────────────────────────────────────────────────────────────
// Base64 helpers
// ─────────────────────────────────────────────────────────────────────────────

/**
 * Encode a `Uint8Array` to a base64 string.
 *
 * @remarks
 * Used to embed binary payload bytes inside the WAL's JSON format.
 * The WAL is a JSON file; raw bytes cannot be safely embedded in JSON
 * without encoding. Base64 is the standard choice because:
 * - It is 100% ASCII-safe.
 * - It is reversible without loss via {@link base64ToBytes}.
 * - `btoa` and `atob` are available in all browser and Worker contexts.
 *
 * @param bytes - Raw payload bytes to encode.
 * @returns     Base64-encoded string.
 */
export function bytesToBase64(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

/**
 * Decode a base64 string produced by {@link bytesToBase64} back to bytes.
 *
 * @remarks
 * Called during WAL application (`OPFSBackend._applyWALOps`) to
 * convert the stored `payloadB64` string back to the `Uint8Array` that
 * gets written to the data file.
 *
 * @param b64 - Base64-encoded string.
 * @returns   Decoded `Uint8Array`.
 */
export function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

const _encoder = new TextEncoder();

const _decoder = new TextDecoder();

/**
 * Encode a UTF-8 string to bytes.
 *
 * @remarks
 * Module-level encoder instance is reused to avoid repeated allocations.
 * The returned `Uint8Array` may share an `ArrayBuffer` with the encoder's
 * internal buffer in some runtimes - see the fileoverview note on
 * `SharedArrayBuffer` for why adapters defensively copy before writing.
 */
export function encodeString(s: string): Uint8Array {
  return _encoder.encode(s);
}

/**
 * Decode a UTF-8 byte array back to a string.
 *
 * @remarks
 * Module-level decoder instance is reused to avoid repeated allocations.
 */
export function decodeBytes(b: Uint8Array): string {
  return _decoder.decode(b);
}

/**
 * @summary Creates an {@linkcode IManifestEntry} and checks it.
 * @description The OPFS backend keeps one manifest entry for each file that it writes. The keys that are not given get their defaults (`schema_version` 1, `expires_at` null, `weight` 1, `backend` 'opfs'). The result is a new object.
 * @example
 * Example 1: A value with its defaults
 * ```ts
 * createManifestEntry({ written_at: 1, filePath: 'shop/cart/items', byteLength: 2 });
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * createManifestEntry({ written_at: 1, filePath: '', byteLength: -1, schema_version: 1, expires_at: null, weight: 1, backend: 'opfs' } as never); // throws ValidationError
 * ```
 * @param {Omit<IManifestEntry, 'schema_version' | 'expires_at' | 'weight' | 'backend'> & Partial<Pick<IManifestEntry, 'schema_version' | 'expires_at' | 'weight' | 'backend'>>} fields The keys of the value.
 * @returns {IManifestEntry} The new value.
 * @throws {ValidationError} When a key has a wrong type or value.
 * @public
 */
export function createManifestEntry(
  fields: Omit<IManifestEntry, 'schema_version' | 'expires_at' | 'weight' | 'backend'> &
    Partial<Pick<IManifestEntry, 'schema_version' | 'expires_at' | 'weight' | 'backend'>>,
): IManifestEntry {
  const value = { schema_version: 1, expires_at: null, weight: 1, backend: 'opfs', ...fields };
  assertManifestEntry(value);
  return value as IManifestEntry;
}
