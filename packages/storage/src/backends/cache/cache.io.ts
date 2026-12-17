/**
 * @fileoverview
 * @summary The I/O of the Cache backend: the global `caches` (CacheStorage).
 * @description Every call to the global `caches` is in this file (conventions, C-09).
 * `CacheBackend` works only on the `Cache` that {@link openCache} opens.
 * @author MathAid
 */

/**
 * @summary Tells if this context has CacheStorage.
 * @returns {boolean} `true` if `caches` is defined.
 * @internal
 */
export function hasCacheStorage(): boolean {
  return typeof caches !== 'undefined';
}

/**
 * @summary Opens (or creates) a cache bucket.
 * @param {string} name The bucket name.
 * @returns {Promise<Cache>} The bucket.
 * @throws {DOMException} If `caches.open()` fails (for example, `SecurityError`).
 * @internal
 */
export function openCache(name: string): Promise<Cache> {
  return caches.open(name);
}

/**
 * @summary Deletes a cache bucket.
 * @param {string} name The bucket name.
 * @returns {Promise<boolean>} `true` if the bucket existed.
 * @throws {DOMException} If `caches.delete()` fails.
 * @internal
 */
export function deleteCache(name: string): Promise<boolean> {
  return caches.delete(name);
}
