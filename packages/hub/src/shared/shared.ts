/**
 * @fileoverview
 * @summary Helpers shared by the hub page and the client: origin matching, partition ids, the message protocol.
 * @description
 * The hub page is a static file with one inline script (see `page.ts`). The
 * functions it needs from here are **self-contained**: they reference no
 * import and no outer variable, so `page.ts` can inline their source text
 * and the page runs the same code the client runs.
 *
 * ```text
 *   originAllowed     origin vs. allowlist ('https://example.com', 'https://*.example.com')
 *   readPartitionId   the hub partition's random id, kept in IndexedDB
 *   THubMessage        client <-> hub messages, tagged so foreign messages are ignored
 *   ```
 *
 * @example
 * Checking an origin
 * ```ts
 * originAllowed('https://a.example.com', ['https://*.example.com']); // true
 * ```
 *
 * @example
 * Reading the partition id in a tab on the apex
 * ```ts
 * const partition = await readPartitionId(indexedDB);
 * ```
 *
 * @author MathAid
 */

/**
 * @summary Whether an origin matches an allowlist.
 *
 * @description
 * A pattern is an exact origin (`https://example.com`) or a wildcard for
 * subdomains at any depth (`https://*.example.com`, which does not match the
 * apex itself). Scheme and port must match exactly. `null` origins never
 * match. Self-contained: the hub page inlines it.
 *
 * @example
 * Example 1: The apex and its subdomains
 * ```ts
 * const site = ['https://example.com', 'https://*.example.com'];
 * originAllowed('https://shop.example.com', site); // true
 * originAllowed('https://example.com.evil.test', site); // false
 * ```
 *
 * @example
 * Example 2: Ports and schemes are part of the origin
 * ```ts
 * originAllowed('http://a.example.com', ['https://*.example.com']); // false
 * ```
 *
 * @param {string} origin The origin to check, as in `MessageEvent.origin`.
 * @param {readonly string[]} patterns The allowlist.
 * @returns {boolean} Whether it matches one pattern.
 *
 * @public
 */
export function originAllowed(origin: string, patterns: readonly string[]): boolean {
  if (!origin || origin === 'null' || origin.includes('*')) return false;
  for (const pattern of patterns) {
    if (pattern === origin) return true;
    const star = pattern.indexOf('://*.');
    if (star < 0) continue;
    const scheme = pattern.slice(0, star + 3);
    const suffix = pattern.slice(star + 4); // '.example.com' or '.example.com:8443'
    if (!origin.startsWith(scheme) || !origin.endsWith(suffix)) continue;
    const label = origin.slice(scheme.length, origin.length - suffix.length);
    if (/^[a-z0-9-]+(\.[a-z0-9-]+)*$/i.test(label)) return true;
  }
  return false;
}

/**
 * @summary Returns this storage partition's random id, creating it on first use.
 *
 * @description
 * The id lives in IndexedDB (database `__platform_hub`, store `meta`), which
 * browsers partition the same way as `BroadcastChannel`. Two hubs that read
 * the same id share a partition. Self-contained: the hub page inlines it.
 *
 * @example
 * Example 1: In the hub page
 * ```ts
 * const partitionId = await readPartitionId(indexedDB);
 * ```
 *
 * @example
 * Example 2: In tests, with fake-indexeddb
 * ```ts
 * import { indexedDB } from 'fake-indexeddb';
 * await readPartitionId(indexedDB);
 * ```
 *
 * @param {IDBFactory} factory The IndexedDB factory.
 * @returns {Promise<string>} The partition id.
 *
 * @public
 */
export function readPartitionId(factory: IDBFactory): Promise<string> {
  return new Promise((resolve, reject) => {
    const open = factory.open('__platform_hub', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('meta');
    open.onerror = () => reject(open.error);
    open.onsuccess = () => {
      const db = open.result;
      const tx = db.transaction('meta', 'readwrite');
      const store = tx.objectStore('meta');
      const get = store.get('partition');
      let id = '';
      get.onsuccess = () => {
        id = typeof get.result === 'string' ? get.result : crypto.randomUUID();
        if (get.result !== id) store.put(id, 'partition');
      };
      tx.oncomplete = () => {
        db.close();
        resolve(id);
      };
      tx.onerror = () => reject(tx.error);
    };
  });
}
