/**
 * @fileoverview
 * @summary The key store of Crypto: non-extractable keys, their sources, and their persistence in IndexedDB.
 * @description
 * Implements the key handling of docs/ARCHITECTURE.md §18.1. A
 * {@linkcode KeyStore} holds the keys of one host in memory, and keeps them in
 * IndexedDB as `CryptoKey` objects. IndexedDB stores a `CryptoKey` by
 * structured clone and never exposes its bytes, so every host and every
 * session of the origin uses the same keys.
 *
 * ```text
 *   source 'device'    first use: generate --> IndexedDB      next sessions: read from IndexedDB
 *   source 'material'  import the injected base64 keys (not persisted, the app gives them again)
 *   source 'fetch'     GET url --> JSON { encrypt, hmac?, previousEncrypt? } --> import
 *   signing keys       always 'device' keys (ECDSA P-256), persisted
 *
 *   purposes           encrypt (AES-GCM 256), hmac (HMAC-SHA-256), sign (ECDSA P-256)
 *   one active key for each purpose; older keys stay to decrypt and verify
 *   ```
 *
 * @example
 * Opening the store in a processor
 * ```ts
 * const keys = await KeyStore.open({ source: { kind: 'device' } }, indexedDB);
 * const key = keys.active('encrypt');
 * ```
 *
 * @example
 * Injected material
 * ```ts
 * await KeyStore.open({ source: { kind: 'material', encrypt: 'q83vEjRWeJCrze8SNFZ4kKvN7xI0VniQq83vEjRWeJA=' } }, undefined);
 * ```
 *
 * @author MathAid
 */

import {
  DEFAULT_DATABASE,
  ALGORITHMS,
  KEY_PURPOSE,
  KEY_USAGE,
  KEY_STORE,
  KEY_SOURCE_KIND,
  HASH_ALGORITHM,
} from '../crypto.const';
import { KeyMaterialError, KeyStoreClosedError, KeyStoreUnsupportedError } from '../crypto.error';
import { canStoreCryptoKey, done, fetchMaterial, inWorkerScope, openDatabase } from '../crypto.io';
import type { TKeyPurpose, IKeyRecord, ICryptoConfig, IKeyMaterial } from '../crypto.types';
import { toHex, utf8, fromBase64Url } from '../encoding/encoding';

/** @summary A new random key id: 16 hex digits. @internal */
const randomId = () => toHex(crypto.getRandomValues(new Uint8Array(8)));

/** @summary A key id derived from key material, stable across sessions. @internal */
async function materialId(
  purpose: TKeyPurpose,
  material: Uint8Array<ArrayBuffer>,
): Promise<string> {
  const digest = new Uint8Array(
    await crypto.subtle.digest(
      HASH_ALGORITHM.SHA_256,
      new Uint8Array([...utf8(purpose), ...material]),
    ),
  );
  return toHex(digest.subarray(0, 8));
}

/** @summary Runs one IndexedDB request and resolves with its result. @internal */
const request = <T>(req: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });

/**
 * @summary The keys of one host: in memory, and in IndexedDB when it exists.
 *
 * @description
 * {@linkcode KeyStore.open} loads the persisted keys and adds the keys of the
 * source. `active(purpose)` gives the key for new operations, and `get(id)`
 * the key that a token or tag names. `rotate` adds a new active key and keeps
 * the old ones. `forget` deletes every persisted key. `clear` empties the
 * memory, which is the zeroization at teardown.
 *
 * The Crypto processor is its only user. It runs in a shared worker, a
 * dedicated worker or on the main thread, and every one of them opens the same
 * database.
 *
 * @example
 * Example 1: Encrypting with the active key
 * ```ts
 * const { id, key } = await keys.active('encrypt');
 * ```
 *
 * @example
 * Example 2: A new key after a suspected leak
 * ```ts
 * const id = await keys.rotate('encrypt');
 * ```
 *
 * @public
 */
export class KeyStore {
  readonly #records = new Map<string, IKeyRecord>();
  #database: IDBDatabase | null;

  /**
   * @summary Creates a store. Use {@linkcode KeyStore.open} instead.
   * @param {IDBDatabase | null} database The open database, or `null` without IndexedDB.
   * @param {IKeyRecord[]} records The keys that are already loaded.
   */
  private constructor(database: IDBDatabase | null, records: IKeyRecord[]) {
    this.#database = database;
    for (const record of records) this.#records.set(record.id, record);
  }

  /**
   * @summary Opens the store: loads the persisted keys and adds the keys of the source.
   *
   * @description
   * With the `device` source, it makes any missing encryption or HMAC key.
   * With `material` or `fetch`, it imports the given keys and makes them
   * active. It always makes a signing key if none exists. Two tabs that open
   * the store at the same time end with the same keys: the check and the
   * insert run in one IndexedDB transaction.
   *
   * @example
   * Example 1: In a worker
   * ```ts
   * const keys = await KeyStore.open(config, self.indexedDB);
   * ```
   *
   * @example
   * Example 2: Without IndexedDB (keys stay in memory)
   * ```ts
   * const keys = await KeyStore.open(config, undefined);
   * keys.persistent; // false
   * ```
   *
   * @param {ICryptoConfig} config The key source and the database name.
   * @param {IDBFactory | undefined} factory The IndexedDB factory, or `undefined` to keep keys in memory.
   * @returns {Promise<KeyStore>} The open store.
   * @throws {KeyMaterialError} When the fetch fails, or the key material is not valid.
   * @throws {KeyStoreUnsupportedError} In a worker that cannot store a `CryptoKey` in IndexedDB (a WebKit shared worker).
   */
  static async open(config: ICryptoConfig, factory: IDBFactory | undefined): Promise<KeyStore> {
    const database = factory
      ? await openDatabase(factory, config.database ?? DEFAULT_DATABASE)
      : null;
    try {
      // A WebKit shared worker cannot store a CryptoKey, and its read of a stored key never
      // ends. Check before the read, so the host fails over at once (CC-37).
      if (database && inWorkerScope() && !(await canStoreCryptoKey(database))) {
        throw new KeyStoreUnsupportedError(
          'This worker cannot store a CryptoKey in IndexedDB. Use another host.',
        );
      }
      const persisted = database
        ? await request(
            database.transaction(KEY_STORE).objectStore(KEY_STORE).getAll() as IDBRequest<
              IKeyRecord[]
            >,
          )
        : [];
      const store = new KeyStore(database, persisted);
      const source = config.source;

      if (source.kind === KEY_SOURCE_KIND.DEVICE) {
        await store.#ensure(KEY_PURPOSE.ENCRYPT);
        await store.#ensure(KEY_PURPOSE.HMAC);
      } else {
        const material =
          source.kind === 'material' ? source : await fetchMaterial(source.url, source.headers);
        await store.#importMaterial(material);
        if (!material.hmac) await store.#ensure(KEY_PURPOSE.HMAC);
      }
      await store.#ensure(KEY_PURPOSE.SIGN);
      return store;
    } catch (error) {
      database?.close();
      throw error;
    }
  }

  /**
   * @summary Tells if the keys are kept in IndexedDB.
   * @returns {boolean} `false` when the store has no database: keys then die with the host.
   */
  get persistent(): boolean {
    return this.#database !== null;
  }

  /**
   * @summary Returns the active key of a purpose.
   * @example
   * Encrypting
   * ```ts
   * const { id, key } = keys.active('encrypt');
   * ```
   * @param {TKeyPurpose} purpose The purpose.
   * @returns {IKeyRecord} The active key.
   * @throws {KeyStoreClosedError} When the store was cleared.
   */
  active(purpose: TKeyPurpose): IKeyRecord {
    for (const record of this.#records.values()) {
      if (record.purpose === purpose && record.active) return record;
    }
    throw new KeyStoreClosedError(`No active ${purpose} key. The key store is closed.`);
  }

  /**
   * @summary Returns a key by its id.
   * @example
   * Decrypting a token
   * ```ts
   * const record = keys.get(token.split('.')[1]);
   * ```
   * @param {string} id The id of the key.
   * @returns {IKeyRecord | undefined} The key, or `undefined` for an unknown id.
   */
  get(id: string): IKeyRecord | undefined {
    return this.#records.get(id);
  }

  /**
   * @summary Returns all keys, oldest first.
   * @example
   * Counting the keys
   * ```ts
   * keys.records().length;
   * ```
   * @returns {IKeyRecord[]} The keys.
   */
  records(): IKeyRecord[] {
    return [...this.#records.values()].sort((a, b) => a.createdAt - b.createdAt);
  }

  /**
   * @summary Makes a new active key for a purpose. The old keys stay.
   * @example
   * Rotating the encryption key
   * ```ts
   * const id = await keys.rotate('encrypt');
   * ```
   * @param {TKeyPurpose} purpose The purpose.
   * @returns {Promise<string>} The id of the new key.
   */
  async rotate(purpose: TKeyPurpose): Promise<string> {
    const record = await generate(purpose, this.persistent);
    for (const old of this.#records.values()) if (old.purpose === purpose) old.active = false;
    this.#records.set(record.id, record);
    if (this.#database) {
      const tx = this.#database.transaction(KEY_STORE, 'readwrite');
      const keys = tx.objectStore(KEY_STORE);
      for (const old of this.#records.values()) if (old.persisted) keys.put({ ...old });
      await done(tx);
    }
    return record.id;
  }

  /**
   * @summary Deletes every persisted key, and every key in memory.
   * @description Data that these keys encrypted can never be decrypted again.
   * The store is unusable after it. A new store makes new keys.
   * @example
   * Erasing the data of a user who leaves
   * ```ts
   * await keys.forget();
   * ```
   * @returns {Promise<void>} Resolves when the keys are deleted.
   */
  async forget(): Promise<void> {
    if (this.#database) {
      const tx = this.#database.transaction(KEY_STORE, 'readwrite');
      tx.objectStore(KEY_STORE).clear();
      await done(tx);
    }
    this.clear();
  }

  /**
   * @summary Removes the keys from memory and closes the database. The persisted keys stay.
   * @example
   * Zeroizing at teardown
   * ```ts
   * teardown: () => keys.clear(),
   * ```
   */
  clear(): void {
    this.#records.clear();
    this.#database?.close();
    this.#database = null;
  }

  /** @summary Makes and persists an active key for a purpose, unless one exists. */
  async #ensure(purpose: TKeyPurpose): Promise<void> {
    if ([...this.#records.values()].some((r) => r.purpose === purpose && r.active)) return;
    const candidate = await generate(purpose, this.persistent);
    if (!this.#database) {
      this.#records.set(candidate.id, candidate);
      return;
    }
    // Another tab may have made one meanwhile: check and insert in one transaction.
    const tx = this.#database.transaction(KEY_STORE, 'readwrite');
    const keys = tx.objectStore(KEY_STORE);
    const all = await request(keys.getAll() as IDBRequest<IKeyRecord[]>);
    const existing = all.find((r) => r.purpose === purpose && r.active);
    if (!existing) keys.put({ ...candidate });
    await done(tx);
    const chosen = existing ?? candidate;
    this.#records.set(chosen.id, chosen);
  }

  /** @summary Imports injected or fetched material as the active encryption and HMAC keys. */
  async #importMaterial(material: IKeyMaterial): Promise<void> {
    /**
     * @throws {KeyMaterialError} When key material from the app or from the key URL is not valid, or the key request failed.
     */
    const add = async (purpose: 'encrypt' | 'hmac', text: string, active: boolean) => {
      const bytes = fromBase64Url(text);
      if (purpose === KEY_PURPOSE.ENCRYPT && bytes.length !== 32) {
        throw new KeyMaterialError('The encryption key material must be 32 bytes (AES-256).');
      }
      const id = await materialId(purpose, bytes);
      const usages: KeyUsage[] =
        purpose === KEY_PURPOSE.ENCRYPT
          ? [KEY_USAGE.ENCRYPT, KEY_USAGE.DECRYPT]
          : [KEY_USAGE.SIGN, KEY_USAGE.VERIFY];
      const key = await crypto.subtle.importKey('raw', bytes, ALGORITHMS[purpose], false, usages);
      if (active)
        for (const old of this.#records.values()) if (old.purpose === purpose) old.active = false;
      this.#records.set(id, { id, purpose, key, createdAt: Date.now(), active, persisted: false });
    };
    for (const old of material.previousEncrypt ?? []) await add(KEY_PURPOSE.ENCRYPT, old, false);
    await add(KEY_PURPOSE.ENCRYPT, material.encrypt, true);
    if (material.hmac) await add(KEY_PURPOSE.HMAC, material.hmac, true);
  }
}

/** @summary Makes a new active key of a purpose. @internal */
async function generate(purpose: TKeyPurpose, persisted: boolean): Promise<IKeyRecord> {
  const id = randomId();
  const createdAt = Date.now();
  if (purpose === KEY_PURPOSE.SIGN) {
    const pair = await crypto.subtle.generateKey(ALGORITHMS.sign, false, [
      KEY_USAGE.SIGN,
      KEY_USAGE.VERIFY,
    ]);
    return {
      id,
      purpose,
      key: pair.privateKey,
      publicKey: pair.publicKey,
      createdAt,
      active: true,
      persisted,
    };
  }
  const usages: KeyUsage[] =
    purpose === KEY_PURPOSE.ENCRYPT
      ? [KEY_USAGE.ENCRYPT, KEY_USAGE.DECRYPT]
      : [KEY_USAGE.SIGN, KEY_USAGE.VERIFY];
  const key = (await crypto.subtle.generateKey(ALGORITHMS[purpose], false, usages)) as CryptoKey;
  return { id, purpose, key, createdAt, active: true, persisted };
}
