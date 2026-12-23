/**
 * @fileoverview
 * @summary The response cache of the Network: memory first, Storage when it runs.
 * @description
 * Entries are kept by method and full URL. The memory part is a small LRU.
 * When Storage runs, entries are also kept there, so they survive a reload.
 * Each persistence choice (encrypted, compressed, both, neither) has its own
 * collection, because Storage sets those steps for each collection
 * (docs/ARCHITECTURE.md §19.1).
 *
 * ```text
 *   get(key, persist)  memory hit --> entry
 *                      memory miss --> the collection of `persist` --> back into memory
 *   set(key, persist)  memory (LRU, evicts the oldest) + the collection of `persist`
 *   collections        network.cache  network.cache.e  network.cache.z  network.cache.ez
 *   ```
 *
 * @example
 * Keeping a response
 * ```ts
 * const cache = new ResponseCache(200);
 * await cache.set('GET https://shop.example/api/me', { status: 200, headers: {}, data: me, etag: null, storedAt: now, expiresAt: now + 60_000 });
 * ```
 *
 * @author MathAid
 */

import type {
  ICacheEntry,
  TCacheCollectionFactory,
  ICacheCollection,
  TCachePersistence,
} from '../network.types';

/**
 * @summary Returns the name of the collection for one persistence choice.
 * @example
 * Example 1: Encrypted and compressed
 * ```ts
 * cacheCollectionName({ encrypt: true, compress: true }); // 'network.cache.ez'
 * ```
 * @example
 * Example 2: Neither
 * ```ts
 * cacheCollectionName({ encrypt: false, compress: false }); // 'network.cache'
 * ```
 * @param {object} persist The choice.
 * @returns {string} The name.
 * @public
 */
export function cacheCollectionName(persist: {
  readonly encrypt: boolean;
  readonly compress: boolean;
}): string {
  const flags = `${persist.encrypt ? 'e' : ''}${persist.compress ? 'z' : ''}`;
  return flags ? `network.cache.${flags}` : 'network.cache';
}

/**
 * @summary The response cache: an LRU in memory, and Storage collections when they are bound.
 * @example
 * Example 1: Memory only
 * ```ts
 * const cache = new ResponseCache(100);
 * ```
 * @example
 * Example 2: With Storage
 * ```ts
 * cache.bind((definition) => storage.commands.collection({ ...definition, maxEntries: 500 }));
 * ```
 * @public
 */
export class ResponseCache {
  readonly #entries = new Map<string, ICacheEntry>();
  #open: TCacheCollectionFactory | null = null;
  readonly #collections = new Map<string, ICacheCollection>();
  // An invalidation that still deletes from Storage. Reads and writes wait for it, so a
  // read cannot bring an entry back into memory while it is being deleted.
  #invalidating: Promise<unknown> = Promise.resolve();

  /**
   * @summary Makes a cache.
   * @param {number} capacity The largest number of entries in memory.
   */
  constructor(
    /**
     * @summary The largest number of entries in memory.
     */
    readonly capacity: number,
  ) {}

  /**
   * @summary Binds the factory of Storage collections, or unbinds it with `null`.
   * @example
   * Binding when Storage starts
   * ```ts
   * cache.bind((definition) => storage.commands.collection(definition));
   * ```
   * @param {TCacheCollectionFactory | null} open Opens a collection for a persistence choice.
   * @returns {void}
   */
  bind(open: TCacheCollectionFactory | null): void {
    this.#open = open;
    this.#collections.clear();
  }

  #collection(persist: TCachePersistence): ICacheCollection | null {
    if (persist === false || !this.#open) return null;
    const choice = { encrypt: persist.encrypt ?? true, compress: persist.compress ?? false };
    const name = cacheCollectionName(choice);
    let collection = this.#collections.get(name);
    if (!collection) this.#collections.set(name, (collection = this.#open({ name, ...choice })));
    return collection;
  }

  /**
   * @summary Returns the key of a request.
   * @example
   * A key
   * ```ts
   * ResponseCache.key('GET', 'https://shop.example/api/me'); // 'GET https://shop.example/api/me'
   * ```
   * @param {string} method The method.
   * @param {string} url The full URL.
   * @returns {string} The key.
   */
  static key(method: string, url: string): string {
    return `${method} ${url}`;
  }

  /**
   * @summary Reads an entry, fresh or not: from memory, else from the collection of the persistence choice.
   * @example
   * Reading
   * ```ts
   * const entry = await cache.get(key, { encrypt: true });
   * ```
   * @param {string} key The key.
   * @param {TCachePersistence} [persist] The persistence choice. The default is encrypted.
   * @returns {Promise<ICacheEntry | undefined>} The entry, or `undefined`.
   */
  async get(key: string, persist: TCachePersistence = {}): Promise<ICacheEntry | undefined> {
    const hit = this.#entries.get(key);
    if (hit) {
      // Most recently used goes last.
      this.#entries.delete(key);
      this.#entries.set(key, hit);
      return hit;
    }
    await this.#invalidating;
    const stored = await this.#collection(persist)
      ?.get(key)
      .catch(() => undefined);
    if (stored) this.#remember(key, stored);
    return stored;
  }

  /**
   * @summary Writes an entry in memory and, when bound, in the collection of the persistence choice.
   * @description A write that Storage refuses (for example, encryption without keys) leaves the entry in memory only.
   * @example
   * Writing
   * ```ts
   * await cache.set(key, entry, { encrypt: true, compress: true });
   * ```
   * @param {string} key The key.
   * @param {ICacheEntry} entry The entry.
   * @param {TCachePersistence} [persist] The persistence choice. The default is encrypted.
   * @returns {Promise<void>} Resolves when the entry is stored.
   */
  async set(key: string, entry: ICacheEntry, persist: TCachePersistence = {}): Promise<void> {
    await this.#invalidating;
    this.#remember(key, entry);
    await this.#collection(persist)
      ?.set(key, entry)
      .catch(() => undefined);
  }

  /**
   * @summary Deletes the entries whose URL starts with a prefix, or all entries, in memory and in every collection.
   * @example
   * Deleting one API
   * ```ts
   * await cache.invalidate('https://shop.example/api/orders');
   * ```
   * @param {string} [prefix] The prefix of the full URL.
   * @returns {Promise<number>} The number of entries deleted from memory.
   */
  async invalidate(prefix?: string): Promise<number> {
    const matches = (key: string) =>
      prefix === undefined || key.slice(key.indexOf(' ') + 1).startsWith(prefix);
    let removed = 0;
    for (const key of [...this.#entries.keys()]) {
      if (!matches(key)) continue;
      this.#entries.delete(key);
      removed++;
    }
    const deleting = (async () => {
      for (const encrypt of [false, true]) {
        for (const compress of [false, true]) {
          const collection = this.#collection({ encrypt, compress });
          if (!collection) continue;
          const keys = await collection.keys().catch(() => [] as string[]);
          for (const key of keys)
            if (matches(key)) await collection.delete(key).catch(() => undefined);
        }
      }
    })();
    this.#invalidating = deleting;
    await deleting;
    return removed;
  }

  #remember(key: string, entry: ICacheEntry) {
    this.#entries.delete(key);
    this.#entries.set(key, entry);
    while (this.#entries.size > this.capacity) {
      this.#entries.delete(this.#entries.keys().next().value!);
    }
  }
}
