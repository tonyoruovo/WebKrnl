/**
 * @fileoverview
 * @summary The types of `@webkrnl/state`.
 * @author MathAid
 */

import type {
  IPersistedState,
  IStatePersistence,
  IUnitDefinition,
  IView,
  THostKind,
} from '@webkrnl/core';
import type { ICryptoConfig } from '@webkrnl/security';

import type { Collection, Batch } from './collection/collection';
import type {
  KEY_CHECKS,
  UNDERLYING_PLATFORMS,
  BACKEND_KINDS,
  TRANSACTION_STRENGTHS,
  EVICTION_POLICIES,
  TRANSACTION_OP_KINDS,
  STORAGE_CHANGE_OPS,
  STATE_STORE_KINDS,
  QUOTA_LEVELS,
} from './storage.const';

/**
 * @summary A schema that can validate a value: a zod schema, or anything with the same `safeParse`.
 * @example
 * Example 1: zod
 * ```ts
 * const schema: ISchemaLike<string[]> = z.array(z.string());
 * ```
 * @example
 * Example 2: Without a library
 * ```ts
 * const schema: ISchemaLike<number> = { safeParse: (v) => typeof v === 'number' ? { success: true, data: v } : { success: false, error: 'not a number' } };
 * ```
 * @template T The type of a valid value.
 * @public
 */
export interface ISchemaLike<T> {
  /**
   * @summary Validates a value.
   * @example
   * Validating
   * ```ts
   * schema.safeParse(['tea']); // { success: true, data: ['tea'] }
   * ```
   * @param {unknown} value The value.
   * @returns The valid value, or the error.
   */
  safeParse(value: unknown): TSafeParseResult<T>;
}

/**
 * @summary The result of {@linkcode ISchemaLike.safeParse}.
 * @example
 * Example 1: Valid
 * ```ts
 * // { success: true, data: ['tea'] }
 * ```
 * @example
 * Example 2: Not valid
 * ```ts
 * // { success: false, error: ZodError }
 * ```
 * @template T The type of a valid value.
 * @public
 */
export type TSafeParseResult<T> =
  | {
      /**
       * @summary The value is valid.
       */
      success: true;
      /**
       * @summary The valid value.
       */
      data: T;
    }
  | {
      /**
       * @summary The value is not valid.
       */
      success: false;
      /**
       * @summary What is wrong, for example a `ZodError`.
       */
      error: unknown;
    };

/**
 * @summary The definition of a collection.
 *
 * @description
 * The functions (`serialize`, `deserialize`, `migrations`) run in the
 * coordinator, maybe in a worker. They must be self-contained: they can use
 * their parameters and the globals of the runtime, but no closure variables
 * or imports (docs/ARCHITECTURE.md §8.8).
 *
 * @example
 * Example 1: A small collection
 * ```ts
 * commands.collection({ name: 'prefs', schema: z.object({ theme: z.enum(['light', 'dark']) }) });
 * ```
 *
 * @example
 * Example 2: Encrypted, at version 2, with a limit
 * ```ts
 * commands.collection({
 *   name: 'drafts',
 *   schema: Draft,
 *   version: 2,
 *   migrations: { 2: (old) => ({ ...(old as object), tags: [] }) },
 *   encrypt: true,
 *   maxEntries: 50,
 * });
 * ```
 *
 * @template T The type of the values.
 * @public
 */
export interface ICollectionDefinition<T> {
  /**
   * @summary The name. It is the module segment of the canonical keys.
   */
  readonly name: string;
  /**
   * @summary Validates each value before a write and after a read.
   */
  readonly schema?: ISchemaLike<T>;
  /**
   * @summary The schema version of new entries. The default is 1.
   */
  readonly version?: number;
  /**
   * @summary The migration steps, by the version that they make.
   * @description `migrations[2]` turns a version 1 value into a version 2 value.
   */
  readonly migrations?: Readonly<Record<number, TMigration>>;
  /**
   * @summary The time to live of an entry, in milliseconds. The default is no expiry.
   */
  readonly ttl?: number | null;
  /**
   * @summary The eviction weight. A higher weight is evicted later. The default is 1.
   */
  readonly weight?: number;
  /**
   * @summary Encrypts the entries with the keys of `@webkrnl/security`, and adds an HMAC tag.
   */
  readonly encrypt?: boolean;
  /**
   * @summary Compresses the entries with gzip. Use it for large text values.
   */
  readonly compress?: boolean;
  /**
   * @summary The largest number of entries. A write deletes the oldest entries above it.
   */
  readonly maxEntries?: number;
  /**
   * @summary Turns a value into text. The default is `JSON.stringify`.
   */
  readonly serialize?: (value: T) => string;
  /**
   * @summary Turns text back into a value. The default is `JSON.parse`.
   */
  readonly deserialize?: (text: string) => T;
  /**
   * @summary Query indexes, by name. Each function returns the index value of a value, or an array for several.
   * @description `lookup(name, value)` then finds entries without reading
   * the whole collection. The functions run in the coordinator, so they must
   * be self-contained. In an encrypted collection, the index stores an HMAC
   * of each value, not the value. After a change to the functions, call `reindex()`.
   */
  readonly indexes?: Readonly<
    Record<string, (value: T) => TIndexValue | readonly TIndexValue[] | null | undefined>
  >;
}

/**
 * @summary The operation of a storage change.
 * @public
 */
export type TStorageChangeOp = (typeof STORAGE_CHANGE_OPS)[number];

/**
 * @summary A change to stored data, in this tab or in another tab.
 * @example
 * Example 1: A write in this tab
 * ```ts
 * // { collection: 'cart', key: 'items', op: 'set', remote: false }
 * ```
 * @example
 * Example 2: A clear in another tab
 * ```ts
 * // { collection: 'cart', key: null, op: 'clear', remote: true }
 * ```
 * @public
 */
export interface IStorageChange {
  /**
   * @summary The collection, or `null` when the whole namespace was cleared.
   */
  readonly collection: string | null;
  /**
   * @summary The key, or `null` for a clear.
   */
  readonly key: string | null;
  /**
   * @summary What happened.
   */
  readonly op: TStorageChangeOp;
  /**
   * @summary Tells if another tab made the change.
   */
  readonly remote: boolean;
}

/**
 * @summary What a collection needs from the Storage subsystem.
 * @public
 */
export interface ICollectionHost {
  /**
   * @summary Sends a request to the coordinator.
   * @example
   * Calling
   * ```ts
   * await host.call({ op: 'count', spec });
   * ```
   * @param {TStorageRequest} request The request.
   * @returns {Promise<unknown>} The result.
   */
  call(request: TStorageRequest): Promise<unknown>;
  /**
   * @summary Announces a change made in this tab.
   * @example
   * Announcing
   * ```ts
   * host.changed({ collection: 'cart', key: 'items', op: 'set' });
   * ```
   * @param {Omit<IStorageChange, 'remote'>} change The change.
   * @returns {void}
   */
  changed(change: Omit<IStorageChange, 'remote'>): void;
  /**
   * @summary Announces a corrupt entry.
   * @example
   * Announcing
   * ```ts
   * host.corrupt('vault', 'pin', 'The integrity tag is wrong.');
   * ```
   * @param {string} collection The collection.
   * @param {string} key The key.
   * @param {string} reason Why the entry is corrupt.
   * @returns {void}
   */
  corrupt(collection: string, key: string, reason: string): void;
  /**
   * @summary Refuses a write that Storage must not do now.
   * @description Storage refuses encrypted writes while its keys do not match the keys of Crypto.
   * @example
   * Checking before a write
   * ```ts
   * host.assertWritable('vault', true);
   * ```
   * @param {string} collection The collection.
   * @param {boolean} encrypted Tells if the write is encrypted.
   * @returns {void}
   * @throws {KeyMismatchError} When the write is refused, because Storage and Crypto use different keys.
   */
  assertWritable(collection: string, encrypted: boolean): void;
  /**
   * @summary Listens to the changes of one collection.
   * @example
   * Listening
   * ```ts
   * const stop = host.listen('cart', (change) => render());
   * ```
   * @param {string} collection The collection.
   * @param {Function} listener Gets each change.
   * @returns {() => void} Stops listening.
   */
  listen(collection: string, listener: (change: IStorageChange) => void): () => void;
}

/**
 * @summary Options of {@linkcode Collection.entries}.
 * @example
 * Example 1: A page
 * ```ts
 * await orders.entries({ limit: 20, offset: 40 });
 * ```
 * @example
 * Example 2: A filter that runs in the coordinator
 * ```ts
 * await orders.entries({ where: (order) => (order as { open: boolean }).open });
 * ```
 * @template T The type of the values.
 * @public
 */
export interface IEntriesOptions<T> {
  /**
   * @summary Keeps the entries for which it returns `true`.
   * @description It runs in the coordinator, before validation, so it must be self-contained.
   */
  readonly where?: (value: T, key: string) => boolean;
  /**
   * @summary The largest number of entries.
   */
  readonly limit?: number;
  /**
   * @summary The number of entries to skip.
   */
  readonly offset?: number;
}

/**
 * @summary The first segments of every canonical key of one app.
 * @public
 */
export interface INamespace {
  /**
   * @summary The name of the app or site.
   */
  readonly domain: string;
  /**
   * @summary The platform segment.
   */
  readonly platform: TUnderlyingPlatform;
  /**
   * @summary The version segment. Increase it to start with a new namespace.
   */
  readonly platformVersion: number;
}

/**
 * @summary The configuration of the coordinator. The subsystem gives it to `setup`.
 *
 * @example
 * Example 1: The defaults of an app
 * ```ts
 * const config: ICoordinatorConfig = { namespace: { domain: 'shop', platform: 'browser', platformVersion: 1 }, database: '__platform_storage', keys: { source: { kind: 'device' } } };
 * ```
 *
 * @example
 * Example 2: Memory only, no encryption
 * ```ts
 * const config: ICoordinatorConfig = { namespace, database: 'test', backends: ['memory'], keys: null };
 * ```
 *
 * @public
 */
export interface ICoordinatorConfig {
  /**
   * @summary The namespace of the keys.
   */
  readonly namespace: INamespace;
  /**
   * @summary The name of the IndexedDB database, the OPFS folder and the cache.
   */
  readonly database: string;
  /**
   * @summary The backend chain. The default depends on the host.
   */
  readonly backends?: readonly TBackendKind[];
  /**
   * @summary The key store of `@webkrnl/security` to open, or `null` for no encryption.
   */
  readonly keys: ICryptoConfig | null;
}

/**
 * @summary One write or delete of a batch.
 * @public
 */
export type TBatchOperation =
  | {
      /**
       * @summary Writes a value.
       */
      readonly op: 'set';
      /**
       * @summary The collection.
       */
      readonly spec: ICollectionSpec;
      /**
       * @summary The key in the collection.
       */
      readonly key: string;
      /**
       * @summary The value.
       */
      readonly value: unknown;
      /**
       * @summary The time to live of this write, in milliseconds.
       */
      readonly ttl?: number | null;
    }
  | {
      /**
       * @summary Deletes a value.
       */
      readonly op: 'delete';
      /**
       * @summary The collection.
       */
      readonly spec: ICollectionSpec;
      /**
       * @summary The key in the collection.
       */
      readonly key: string;
    };

/**
 * @summary The requests that the coordinator handles.
 * @description Functions in a request (the functions of a spec, `where`,
 * `comparator`) travel as portable functions.
 * @public
 */
export type TStorageRequest =
  | {
      /**
       * @summary Returns the {@linkcode ICoordinatorStatus}.
       */
      readonly op: 'status';
    }
  | {
      /**
       * @summary Reads one value. It returns a {@linkcode IReadResult}.
       */
      readonly op: 'get';
      /**
       * @summary The collection.
       */
      readonly spec: ICollectionSpec;
      /**
       * @summary The key in the collection.
       */
      readonly key: string;
    }
  | {
      /**
       * @summary Writes one value.
       */
      readonly op: 'set';
      /**
       * @summary The collection.
       */
      readonly spec: ICollectionSpec;
      /**
       * @summary The key in the collection.
       */
      readonly key: string;
      /**
       * @summary The value.
       */
      readonly value: unknown;
      /**
       * @summary The time to live of this write, in milliseconds, or `null` for no expiry.
       */
      readonly ttl?: number | null;
      /**
       * @summary The eviction weight of this write.
       */
      readonly weight?: number;
    }
  | {
      /**
       * @summary Deletes one value.
       */
      readonly op: 'delete';
      /**
       * @summary The collection.
       */
      readonly spec: ICollectionSpec;
      /**
       * @summary The key in the collection.
       */
      readonly key: string;
    }
  | {
      /**
       * @summary Returns the entries of a collection. It returns a {@linkcode IListResult}.
       */
      readonly op: 'list';
      /**
       * @summary The collection.
       */
      readonly spec: ICollectionSpec;
      /**
       * @summary Keeps the entries for which it returns `true`.
       */
      readonly where?: (value: unknown, key: string) => boolean;
      /**
       * @summary Returns only the keys, without decoding the values.
       */
      readonly keysOnly?: boolean;
      /**
       * @summary The largest number of entries.
       */
      readonly limit?: number;
      /**
       * @summary The number of entries to skip.
       */
      readonly offset?: number;
    }
  | {
      /**
       * @summary Returns the entries whose index has a value. It returns a {@linkcode IListResult}.
       */
      readonly op: 'lookup';
      /**
       * @summary The collection.
       */
      readonly spec: ICollectionSpec;
      /**
       * @summary The name of the index.
       */
      readonly index: string;
      /**
       * @summary The value to look up.
       */
      readonly value: TIndexValue;
      /**
       * @summary Keeps the entries for which it returns `true`.
       */
      readonly where?: (value: unknown, key: string) => boolean;
      /**
       * @summary The largest number of entries.
       */
      readonly limit?: number;
      /**
       * @summary The number of entries to skip.
       */
      readonly offset?: number;
    }
  | {
      /**
       * @summary Builds all index entries of a collection again. It returns the number of entries indexed.
       */
      readonly op: 'reindex';
      /**
       * @summary The collection.
       */
      readonly spec: ICollectionSpec;
    }
  | {
      /**
       * @summary Counts the entries of a collection.
       */
      readonly op: 'count';
      /**
       * @summary The collection.
       */
      readonly spec: ICollectionSpec;
    }
  | {
      /**
       * @summary Deletes the entries of a collection, or of the whole namespace.
       */
      readonly op: 'clear';
      /**
       * @summary The collection. Without it, the whole namespace is cleared.
       */
      readonly spec?: ICollectionSpec;
    }
  | {
      /**
       * @summary Applies writes and deletes in one backend transaction.
       */
      readonly op: 'batch';
      /**
       * @summary The operations, in order.
       */
      readonly operations: readonly TBatchOperation[];
    }
  | {
      /**
       * @summary Migrates every old entry of a collection. It returns the number migrated.
       */
      readonly op: 'migrate';
      /**
       * @summary The collection.
       */
      readonly spec: ICollectionSpec;
    }
  | {
      /**
       * @summary Returns the {@linkcode IQuotaEstimate} of the backend.
       */
      readonly op: 'estimate';
    }
  | {
      /**
       * @summary Deletes entries to free space. It returns the bytes freed.
       */
      readonly op: 'evict';
      /**
       * @summary The bytes to free.
       */
      readonly bytes: number;
      /**
       * @summary The tie-break between entries of the same weight.
       */
      readonly policy: TEvictionPolicy;
      /**
       * @summary The order for the `user` policy.
       */
      readonly comparator?: (
        a: { key: TCanonicalKey; envelope: IStorageEnvelope<unknown> },
        b: { key: TCanonicalKey; envelope: IStorageEnvelope<unknown> },
      ) => number;
    }
  | {
      /**
       * @summary Opens the key store again, after a rotation or `forget` in Crypto.
       */
      readonly op: 'reload-keys';
    };

/**
 * @summary What the coordinator reports about itself.
 * @example
 * Example 1: In a shared worker
 * ```ts
 * // { backend: 'indexeddb', probes: { indexeddb: true }, persistent: true, encryption: true, keyIds: { encrypt: '3f…', hmac: '9a…' }, locks: true }
 * ```
 * @example
 * Example 2: After a failover, with no persistent backend
 * ```ts
 * // { backend: 'memory', probes: { indexeddb: false, opfs: false, ... , memory: true }, persistent: false, encryption: false, keyIds: null, locks: true }
 * ```
 * @public
 */
export interface ICoordinatorStatus {
  /**
   * @summary The active backend.
   */
  readonly backend: TBackendKind;
  /**
   * @summary The probe result of each backend that was tried.
   */
  readonly probes: Readonly<Partial<Record<TBackendKind, boolean>>>;
  /**
   * @summary Tells if the data survives a reload.
   */
  readonly persistent: boolean;
  /**
   * @summary Tells if encryption is configured.
   */
  readonly encryption: boolean;
  /**
   * @summary The ids of the active encryption and HMAC keys, or `null` when the keys are not open.
   * @description Storage compares them with the state of Crypto (the key check).
   */
  readonly keyIds: {
    /**
     * @summary The id of the active encryption key.
     */
    readonly encrypt: string;
    /**
     * @summary The id of the active HMAC key.
     */
    readonly hmac: string;
  } | null;
  /**
   * @summary Tells if requests run inside a Web Lock, so more than one coordinator keeps one order.
   */
  readonly locks: boolean;
}

/**
 * @summary The result of a `get`.
 * @example
 * Example 1: Found
 * ```ts
 * // { found: true, value: { total: 3 } }
 * ```
 * @example
 * Example 2: A corrupt entry
 * ```ts
 * // { found: false, corrupt: 'The integrity tag is wrong.' }
 * ```
 * @public
 */
export interface IReadResult {
  /**
   * @summary Tells if the key has a readable value.
   */
  readonly found: boolean;
  /**
   * @summary The value, when found.
   */
  readonly value?: unknown;
  /**
   * @summary Why the entry is corrupt. The coordinator deleted it.
   */
  readonly corrupt?: string;
}

/**
 * @summary The result of a `list`.
 * @example
 * Example 1: Two entries
 * ```ts
 * // { entries: [{ key: 'a', value: 1 }, { key: 'b', value: 2 }], corrupt: [] }
 * ```
 * @example
 * Example 2: Keys only
 * ```ts
 * // { entries: [{ key: 'a' }, { key: 'b' }], corrupt: [] }
 * ```
 * @public
 */
export interface IListResult {
  /**
   * @summary The matching entries, oldest write first.
   */
  readonly entries: ReadonlyArray<{ readonly key: string; readonly value?: unknown }>;
  /**
   * @summary The keys of corrupt entries that the coordinator found and deleted.
   */
  readonly corrupt: readonly string[];
}

/**
 * @summary Options of {@linkcode createCoordinator}.
 * @public
 */
export interface ICoordinatorOptions {
  /**
   * @summary The IndexedDB factory for the key store on the main thread. `null` keeps keys in memory.
   */
  readonly indexedDB?: IDBFactory | null;
}

/**
 * @summary A value that an index function can return: one value, or several for a multi-entry index.
 * @public
 */
export type TIndexValue = string | number | boolean;

/**
 * @summary An index function: returns the index value (or values) of a stored value.
 * @description It runs in the coordinator, maybe in a worker, so it must be self-contained.
 * @public
 */
export type TIndexFunction = (
  value: unknown,
) => TIndexValue | readonly TIndexValue[] | null | undefined;

/**
 * @summary Options of {@linkcode createStatePersistence}.
 * @example
 * Example 1: A separate database
 * ```ts
 * createStatePersistence({ database: 'shop-state' });
 * ```
 * @example
 * Example 2: Memory only, for tests
 * ```ts
 * createStatePersistence({ indexedDB: null, localStorage: null });
 * ```
 * @public
 */
export interface IStatePersistenceOptions {
  /**
   * @summary The name of the IndexedDB database, and the prefix of `localStorage` keys. The default is `__platform_state`.
   */
  readonly database?: string;
  /**
   * @summary The IndexedDB factory. `null` skips IndexedDB.
   */
  readonly indexedDB?: IDBFactory | null;
  /**
   * @summary The `localStorage` to fall back to. `null` skips it.
   */
  readonly localStorage?: Storage | null;
}

/**
 * @summary Where the state persistence adapter keeps the state.
 * @public
 */
export type TStateStoreKind = (typeof STATE_STORE_KINDS)[number];

/**
 * @summary A {@linkcode IStatePersistence} that tells where it keeps the state.
 * @public
 */
export interface IStorageStatePersistence extends IStatePersistence {
  /**
   * @summary Where the state is kept. It is known after the first `load` or `save`.
   * @example
   * Checking
   * ```ts
   * await persistence.ready(); // 'indexeddb'
   * ```
   * @returns {Promise<'indexeddb' | 'localstorage' | 'memory'>} The kind of store.
   */
  ready(): Promise<TStateStoreKind>;
}

/** @internal */
export interface IStore {
  readonly kind: TStateStoreKind;
  get(id: string): Promise<IPersistedState<object> | undefined>;
  put(id: string, state: IPersistedState<object>): Promise<void>;
}

/**
 * @summary A migration step: turns a value of the previous schema version into a value of this version.
 * @public
 */
export type TMigration = (value: unknown) => unknown;

/**
 * @summary What the coordinator must know about a collection.
 *
 * @description
 * The main thread makes it from a {@linkcode ICollectionDefinition}. The
 * functions travel to the worker as portable functions, so they must be
 * self-contained (docs/ARCHITECTURE.md §8.8).
 *
 * @example
 * Example 1: An encrypted collection
 * ```ts
 * const spec: ICollectionSpec = { name: 'vault', version: 1, ttl: null, weight: 10, encrypt: true, compress: false, maxEntries: null };
 * ```
 *
 * @example
 * Example 2: A collection at version 2
 * ```ts
 * const spec: ICollectionSpec = { ...base, version: 2, migrations: { 2: (old) => ({ ...(old as object), tags: [] }) } };
 * ```
 *
 * @public
 */
export interface ICollectionSpec {
  /**
   * @summary The name of the collection. It is the module segment of the canonical key.
   */
  readonly name: string;
  /**
   * @summary The schema version of new entries.
   */
  readonly version: number;
  /**
   * @summary The default time to live of an entry, in milliseconds, or `null` for no expiry.
   */
  readonly ttl: number | null;
  /**
   * @summary The eviction weight of the entries. A higher weight is evicted later.
   */
  readonly weight: number;
  /**
   * @summary Encrypts new entries and adds an HMAC tag.
   */
  readonly encrypt: boolean;
  /**
   * @summary Compresses new entries with gzip.
   */
  readonly compress: boolean;
  /**
   * @summary The largest number of entries. A write removes the oldest entries above it.
   */
  readonly maxEntries: number | null;
  /**
   * @summary Turns a value into text. The default is `JSON.stringify`.
   */
  readonly serialize?: (value: unknown) => string;
  /**
   * @summary Turns text back into a value. The default is `JSON.parse`.
   */
  readonly deserialize?: (text: string) => unknown;
  /**
   * @summary The migration steps, by the version that they make.
   * @description `migrations[2]` turns a version 1 value into a version 2
   * value. A missing step keeps the value as it is.
   */
  readonly migrations?: Readonly<Record<number, TMigration>>;
  /**
   * @summary The query indexes, by name. Each function returns the index value (or values) of a value.
   */
  readonly indexes?: Readonly<Record<string, TIndexFunction>>;
}

/**
 * @summary The result of {@linkcode decode}.
 * @example
 * Example 1: A current entry
 * ```ts
 * // { value: { total: 3 }, migrated: false }
 * ```
 * @example
 * Example 2: A migrated entry, to write back
 * ```ts
 * if (result.migrated) await backend.write(key, await encode(result.value, spec, keys));
 * ```
 * @public
 */
export interface IDecoded {
  /**
   * @summary The value, migrated to the version of the collection.
   */
  readonly value: unknown;
  /**
   * @summary Tells if a migration step ran, so the entry must be written back.
   */
  readonly migrated: boolean;
}

/**
 * @summary The result of the key check between Storage and Crypto.
 * @description `match`: both use the same keys. `mismatch`: they do not,
 * and Storage refuses encrypted writes. `unchecked`: Crypto does not run, or
 * Storage has no encryption.
 * @public
 */
export type TKeyCheck = (typeof KEY_CHECKS)[number];

/**
 * @summary How full the quota is.
 * @public
 */
export type TQuotaLevel = (typeof QUOTA_LEVELS)[number];

/**
 * @summary The payload of `storage:quota`.
 * @example
 * Example 1: Warning
 * ```ts
 * // { level: 'warning', used: 41943040, available: 10485760, ratio: 0.8 }
 * ```
 * @example
 * Example 2: Critical, after an eviction
 * ```ts
 * // { level: 'critical', used: 49807360, available: 2621440, ratio: 0.95, freed: 8388608 }
 * ```
 * @public
 */
export interface IQuotaAlert extends IQuotaEstimate {
  /**
   * @summary `warning` or `critical`.
   */
  readonly level: TQuotaLevel;
  /**
   * @summary The bytes that an eviction freed, at the critical level.
   */
  readonly freed?: number;
}

/**
 * @summary The payload of `storage:corrupt`.
 * @example
 * Example 1: A wrong tag
 * ```ts
 * // { collection: 'vault', key: 'pin', reason: 'The integrity tag is wrong.' }
 * ```
 * @example
 * Example 2: A value that fails the schema
 * ```ts
 * // { collection: 'prefs', key: 'main', reason: '[storage] The value for "prefs:main" does not match the schema.' }
 * ```
 * @public
 */
export interface ICorruptEntry {
  /**
   * @summary The collection.
   */
  readonly collection: string;
  /**
   * @summary The key.
   */
  readonly key: string;
  /**
   * @summary Why the entry cannot be read.
   */
  readonly reason: string;
}

/**
 * @summary Options of {@linkcode createStorage}.
 *
 * @example
 * Example 1: An app
 * ```ts
 * createStorage({ domain: 'shop' });
 * ```
 *
 * @example
 * Example 2: Tests and sandboxes: main thread, memory, no encryption
 * ```ts
 * createStorage({ domain: 'demo', hosts: ['virtual'], backends: ['memory'], keys: null });
 * ```
 *
 * @public
 */
export interface IStorageOptions {
  /**
   * @summary The name of the app, the first segment of every key.
   * @description The default is `location.hostname`, or `app` without a location.
   */
  readonly domain?: string;
  /**
   * @summary The platform segment of the keys. The default is `browser`.
   */
  readonly platform?: TUnderlyingPlatform;
  /**
   * @summary The version segment of the keys. The default is 1.
   */
  readonly platformVersion?: number;
  /**
   * @summary The hosts to try, in order. The default is `['shared', 'virtual']`.
   */
  readonly hosts?: readonly THostKind[];
  /**
   * @summary The backend chain. The default depends on the host.
   */
  readonly backends?: readonly TBackendKind[];
  /**
   * @summary The name of the database, the OPFS folder and the cache. The default is `__platform_storage`.
   */
  readonly database?: string;
  /**
   * @summary The key store of `@webkrnl/security`, or `null` for no encryption.
   * @description Give the same source as `createCrypto`. The default is the device keys.
   */
  readonly keys?: ICryptoConfig | null;
  /**
   * @summary The quota monitor, or `false` to turn it off.
   */
  readonly quota?:
    | {
        /**
         * @summary The time between checks, in milliseconds. The default is 60 000.
         */
        readonly intervalMs?: number;
        /**
         * @summary The warning level, from 0 to 1. The default is 0.8.
         */
        readonly warning?: number;
        /**
         * @summary The critical level, from 0 to 1. The default is 0.95.
         */
        readonly critical?: number;
      }
    | false;
  /**
   * @summary Extra features of the subsystem (ARCHITECTURE §24.5).
   * @description A feature brings its own state, processors and features. It
   * cannot replace a built-in feature (`FeatureConflictError`). To switch a
   * built-in feature off, use the kernel option `disabled`.
   */
  readonly features?: readonly IUnitDefinition[];
}

/**
 * @summary The state of the Storage subsystem.
 * @example
 * Example 1: In a shared worker
 * ```ts
 * // { host: 'shared', backend: 'indexeddb', persistent: true, encryption: true, probes: { indexeddb: true }, quota: null }
 * ```
 * @example
 * Example 2: After a failover in a private window
 * ```ts
 * // { host: 'virtual', backend: 'memory', persistent: false, ... }
 * ```
 * @public
 */
export interface IStorageData {
  /**
   * @summary The host of the coordinator, or `null` before it starts.
   */
  host: THostKind | null;
  /**
   * @summary The active backend, or `null` before the coordinator starts.
   */
  backend: TBackendKind | null;
  /**
   * @summary Tells if the data survives a reload.
   * @description Derived from `backend`: `true` when it is one of the persistent
   * backends. Only the status refresh of the coordinator writes it (CC-09 item 2.1).
   */
  persistent: boolean;
  /**
   * @summary Tells if encryption is configured.
   * @description Derived from the `keys` option: `true` when it is not `null`.
   * Only the status refresh of the coordinator writes it (CC-09 item 2.6).
   */
  encryption: boolean;
  /**
   * @summary The probe result of each backend that the coordinator tried.
   */
  probes: Partial<Record<TBackendKind, boolean>>;
  /**
   * @summary The last quota estimate, or `null` before the first check.
   */
  quota: IQuotaEstimate | null;
  /**
   * @summary The result of the key check between Storage and Crypto.
   */
  keyCheck: TKeyCheck;
}

/**
 * @summary The control interface of the Storage subsystem.
 * @public
 */
export interface IStorageControl {
  /**
   * @summary The commands.
   */
  readonly commands: {
    /**
     * @summary Returns the collection with this definition.
     * @example
     * A cart
     * ```ts
     * const cart = commands.collection({ name: 'cart', schema: z.array(z.string()) });
     * ```
     * @param {ICollectionDefinition<T>} definition The definition.
     * @returns {Collection<T>} The collection.
     */
    collection<T>(definition: ICollectionDefinition<T>): Collection<T>;
    /**
     * @summary Applies writes and deletes on several collections in one backend transaction.
     * @example
     * Checkout
     * ```ts
     * await commands.batch((batch) => batch.delete(cart, 'items').set(orders, id, order));
     * ```
     * @param {Function} build Adds the operations to the batch.
     * @returns {Promise<void>} Resolves when all operations are applied.
     */
    batch(build: (batch: Batch) => void): Promise<void>;
    /**
     * @summary Checks the quota now.
     * @example
     * Checking
     * ```ts
     * const { ratio } = await commands.estimate();
     * ```
     * @returns {Promise<IQuotaEstimate>} The estimate.
     */
    estimate(): Promise<IQuotaEstimate>;
    /**
     * @summary Deletes entries to free space: expired entries first, then the lowest weight.
     * @example
     * Freeing 5 MB
     * ```ts
     * await commands.evict(5 * 1024 * 1024);
     * ```
     * @param {number} bytes The bytes to free.
     * @param {TEvictionPolicy} [policy] The tie-break between entries of the same weight. The default is `lru`.
     * @returns {Promise<number>} The bytes freed.
     */
    evict(bytes: number, policy?: TEvictionPolicy): Promise<number>;
    /**
     * @summary Deletes every entry of the namespace, in every collection.
     * @example
     * Erasing at account deletion
     * ```ts
     * await commands.clear();
     * ```
     * @returns {Promise<void>} Resolves when the entries are deleted.
     */
    clear(): Promise<void>;
  };
  /**
   * @summary The views.
   */
  readonly views: {
    /**
     * @summary The state of the subsystem.
     */
    readonly state: IView<IStorageData>;
  };
}

/**
 * @summary The platform segment of a canonical key.
 * @description `browser` fits most web apps. The others let one domain keep
 * separate data for native shells or browsers.
 * @public
 */
export type TUnderlyingPlatform = (typeof UNDERLYING_PLATFORMS)[number];

/**
 * @summary The parts of a canonical key, before {@linkcode buildCanonicalKey} joins them.
 *
 * @description
 * A canonical key is `<domain>:<platform>:<platformVersion>:<callingModule>:<actualKey>`.
 * The first four parts are the namespace of one module of one app. Keeping
 * the parts separate lets code build prefixes and check keys without string splitting.
 *
 * @example
 * Example 1: The cart of a shop
 * ```ts
 * const segments: ICanonicalKeySegments = { domain: 'shop', platform: 'browser', platformVersion: 1, callingModule: 'cart', actualKey: 'items' };
 * ```
 *
 * @example
 * Example 2: The prefix of a module
 * ```ts
 * buildModulePrefix({ ...segments, actualKey: '' }); // 'shop:browser:1:cart:'
 * ```
 *
 * @public
 */
export interface ICanonicalKeySegments {
  /**
   * @summary The name of the app or site, for example `shop`.
   */
  domain: string;
  /**
   * @summary The platform of the data.
   */
  platform: TUnderlyingPlatform;
  /**
   * @summary The version of the platform data, a positive number.
   * @description Increase it to start with a new namespace after an incompatible change.
   */
  platformVersion: number;
  /**
   * @summary The module that owns the entry, for example `cart` or `logger`.
   */
  callingModule: string;
  /**
   * @summary The key that the module chose, for example `items`.
   */
  actualKey: string;
}

/**
 * @summary A full canonical key: `<domain>:<platform>:<platformVersion>:<callingModule>:<actualKey>`.
 * @public
 */
export type TCanonicalKey = `${string}:${TUnderlyingPlatform}:${number}:${string}:${string}`;

/**
 * @summary The kinds of backend.
 * @public
 */
export type TBackendKind = (typeof BACKEND_KINDS)[number];

/**
 * @summary The atomicity that a backend can give to a transaction.
 * @description
 * - `serializable`: a real transaction (IndexedDB).
 * - `compensating`: the backend restores a snapshot after a failure. Another tab can see the middle state (Web Storage, OPFS, Cache).
 * - `best-effort`: in-process only, with no durability (memory).
 * @public
 */
export type TTransactionStrength = (typeof TRANSACTION_STRENGTHS)[number];

/**
 * @summary The wrapper of every stored value.
 *
 * @description
 * The coordinator puts the processed value in `payload` and adds the
 * metadata that reads, migrations, expiry and eviction need. Callers of
 * Storage never see the envelope.
 *
 * @example
 * Example 1: An encrypted entry
 * ```ts
 * // { payload: 'v1.3f9a…', schema_version: 2, written_at: 1700000000000, expires_at: null, weight: 1, backend: 'indexeddb', integrity: 'b2…' }
 * ```
 *
 * @example
 * Example 2: Checking expiry
 * ```ts
 * const expired = envelope.expires_at !== null && envelope.expires_at <= Date.now();
 * ```
 *
 * @template T The type of the stored payload: a string for most backends.
 * @public
 */
export interface IStorageEnvelope<T = unknown> {
  /**
   * @summary The stored value, already processed by the coordinator.
   * @description For most backends it is a string: serialized, and maybe compressed and encrypted.
   */
  payload: T;
  /**
   * @summary The schema version of the collection when the entry was written.
   * @description A read migrates an entry with an older version.
   */
  schema_version: number;
  /**
   * @summary The time of the write, in Unix milliseconds.
   */
  written_at: number;
  /**
   * @summary The time when the entry expires, in Unix milliseconds, or `null` for never.
   */
  expires_at: number | null;
  /**
   * @summary The eviction weight. A higher weight is evicted later.
   */
  weight: number;
  /**
   * @summary The backend that wrote the entry.
   */
  backend: TBackendKind;
  /**
   * @summary An HMAC tag over `payload`, when the collection uses integrity checks.
   */
  integrity?: string;
}

/**
 * @summary An estimate of the storage use of the origin.
 *
 * @example
 * Example 1: Half full
 * ```ts
 * // { used: 52428800, available: 52428800, ratio: 0.5 }
 * ```
 *
 * @example
 * Example 2: A warning level
 * ```ts
 * if (estimate.ratio >= 0.8) warnUser();
 * ```
 *
 * @public
 */
export interface IQuotaEstimate {
  /**
   * @summary The bytes in use.
   */
  used: number;
  /**
   * @summary The bytes that are still available.
   */
  available: number;
  /**
   * @summary The part in use, from 0 to 1.
   */
  ratio: number;
}

/**
 * @summary How an eviction chooses between entries of the same weight.
 * @description
 * - `lru`: the entry that was written longest ago first.
 * - `lfu`: the entry that was read the least first (backends that count reads).
 * - `fifo`: the oldest `written_at` first.
 * - `user`: the comparator that the caller gives.
 * @public
 */
export type TEvictionPolicy = (typeof EVICTION_POLICIES)[number];

/**
 * @summary The result of the probe of a backend.
 *
 * @example
 * Example 1: Available
 * ```ts
 * // { available: true, latency: 3 }
 * ```
 *
 * @example
 * Example 2: Not available in a worker
 * ```ts
 * // { available: false, reason: 'localStorage is not defined' }
 * ```
 *
 * @public
 */
export interface ICapabilityResult {
  /**
   * @summary Tells if the backend works here.
   */
  available: boolean;
  /**
   * @summary The time of the write-read-delete smoke test, in milliseconds.
   */
  latency?: number;
  /**
   * @summary Why the backend does not work, when `available` is `false`.
   */
  reason?: string;
}

/**
 * @summary Criteria for `query` and `count`.
 *
 * @example
 * Example 1: The first page of a module
 * ```ts
 * backend.query({ prefix: 'shop:browser:1:orders:', limit: 20 });
 * ```
 *
 * @example
 * Example 2: Including expired entries, for a cleanup
 * ```ts
 * backend.query({ prefix, excludeExpired: false });
 * ```
 *
 * @public
 */
export interface IStorageQuery {
  /**
   * @summary Keeps the keys that start with this text.
   */
  prefix?: string;
  /**
   * @summary Keeps the entries with this schema version.
   */
  schema_version?: number;
  /**
   * @summary Leaves out the expired entries.
   * @description The default is `true`.
   */
  excludeExpired?: boolean;
  /**
   * @summary The largest number of results.
   */
  limit?: number;
  /**
   * @summary The number of results to skip, for pagination.
   */
  offset?: number;
}

/**
 * @summary Options of a write.
 *
 * @example
 * Example 1: A write in a transaction
 * ```ts
 * await backend.write(key, envelope, { transactionId: tx.id });
 * ```
 *
 * @example
 * Example 2: A cancellable write
 * ```ts
 * await backend.write(key, envelope, { signal: controller.signal });
 * ```
 *
 * @public
 */
export interface IWriteOptions {
  /**
   * @summary The time to live of this write, in milliseconds, or `null` for no expiry.
   */
  ttl?: number | null;
  /**
   * @summary The eviction weight of this write.
   */
  weight?: number;
  /**
   * @summary The transaction that this write belongs to.
   * @description The backend buffers the write until the transaction commits.
   */
  transactionId?: string;
  /**
   * @summary Aborts the write.
   */
  signal?: AbortSignal;
}

/**
 * @summary Options of a read.
 *
 * @example
 * Example 1: Reading an expired entry for diagnostics
 * ```ts
 * await backend.read(key, { respectTtl: false });
 * ```
 *
 * @example
 * Example 2: A cancellable read
 * ```ts
 * await backend.read(key, { signal: controller.signal });
 * ```
 *
 * @public
 */
export interface IReadOptions {
  /**
   * @summary Deletes an expired entry and returns `null`.
   * @description The default is `true`.
   */
  respectTtl?: boolean;
  /**
   * @summary Aborts the read.
   */
  signal?: AbortSignal;
}

/**
 * @summary The kinds of operation in a transaction.
 * @public
 */
export type TTransactionOpKind = (typeof TRANSACTION_OP_KINDS)[number];

/**
 * @summary A transaction of a backend: buffered operations that commit together.
 *
 * @description
 * `beginTransaction()` returns it. Writes and deletes with its `id` as
 * `transactionId` go to a buffer. `commit()` applies them, and `rollback()`
 * drops them. The other `rollback` forms remove some buffered operations and
 * keep the transaction open.
 *
 * @example
 * Example 1: Commit or roll back
 * ```ts
 * const tx = await backend.beginTransaction();
 * try {
 *   await backend.write(key, envelope, { transactionId: tx.id });
 *   await tx.commit();
 * } catch {
 *   await tx.rollback();
 * }
 * ```
 *
 * @example
 * Example 2: Removing the deletes before a commit
 * ```ts
 * await tx.rollback((op) => op.kind === 'delete');
 * await tx.commit();
 * ```
 *
 * @public
 */
export interface ITransaction {
  /**
   * @summary The id of the transaction. Pass it as `transactionId`.
   */
  readonly id: string;
  /**
   * @summary The atomicity of the transaction.
   */
  readonly strength: TTransactionStrength;
  /**
   * @summary The buffered operations, oldest first.
   */
  readonly operations: readonly ITransactionOp[];
  /**
   * @summary Applies all buffered operations and closes the transaction.
   * @example
   * Committing
   * ```ts
   * await tx.commit();
   * ```
   * @returns {Promise<void>} Resolves when the operations are applied.
   * @throws {Error} When the backend refuses an operation. The backend then restores the old state as its strength allows.
   */
  commit(): Promise<void>;
  /**
   * @summary Drops all buffered operations and closes the transaction.
   * @description It does not throw.
   * @example
   * Rolling back after a failure
   * ```ts
   * catch { await tx.rollback(); }
   * ```
   * @returns {Promise<void>} Resolves when the transaction is closed.
   */
  rollback(): Promise<void>;
  /**
   * @summary Removes one buffered operation by its position. The transaction stays open.
   * @example
   * Removing the second operation
   * ```ts
   * const [removed] = await tx.rollback(1);
   * ```
   * @param {number} index The position of the operation, from 0.
   * @returns {Promise<Readonly<[ITransactionOp | undefined]>>} The removed operation, or `undefined` for a position that does not exist.
   */
  rollback(index: number): Promise<Readonly<[ITransactionOp | undefined]>>;
  /**
   * @summary Removes the buffered operations on one key. The transaction stays open.
   * @example
   * Cancelling the changes to one entry
   * ```ts
   * await tx.rollback(key);
   * ```
   * @param {TCanonicalKey} canonicalKey The key.
   * @returns {Promise<ReadonlyArray<ITransactionOp>>} The removed operations.
   */
  rollback(canonicalKey: TCanonicalKey): Promise<ReadonlyArray<ITransactionOp>>;
  /**
   * @summary Removes the buffered operations under a key or a module prefix. The transaction stays open.
   * @description Without `actualKey`, the segments name a module prefix, and
   * the operations on every key of that module are removed.
   * @example
   * Cancelling the changes of one module
   * ```ts
   * await tx.rollback({ ...segments, actualKey: '' });
   * ```
   * @param {ICanonicalKeySegments} path The segments of the key or the prefix.
   * @returns {Promise<ReadonlyArray<ITransactionOp>>} The removed operations.
   */
  rollback(path: ICanonicalKeySegments): Promise<ReadonlyArray<ITransactionOp>>;
  /**
   * @summary Removes the buffered operations that match a predicate. The transaction stays open.
   * @example
   * Removing every delete
   * ```ts
   * await tx.rollback((op) => op.kind === 'delete');
   * ```
   * @param {TTxOpPredicate} predicate Returns `true` for an operation to remove.
   * @returns {Promise<ReadonlyArray<ITransactionOp>>} The removed operations.
   */
  rollback(predicate: TTxOpPredicate): Promise<ReadonlyArray<ITransactionOp>>;
}

/**
 * @summary One buffered operation of a transaction.
 *
 * @example
 * Example 1: A write
 * ```ts
 * // { kind: 'write', key: 'shop:browser:1:cart:items' }
 * ```
 *
 * @example
 * Example 2: A clear of a module
 * ```ts
 * // { kind: 'clear', prefix: 'shop:browser:1:cart:' }
 * ```
 *
 * @public
 */
export interface ITransactionOp {
  /**
   * @summary The kind of operation.
   */
  kind: TTransactionOpKind;
  /**
   * @summary The key of a write or a delete.
   */
  key?: TCanonicalKey;
  /**
   * @summary The prefix of a clear.
   */
  prefix?: string;
}

/**
 * @summary Chooses buffered operations for `rollback(predicate)`.
 * @public
 */
export type TTxOpPredicate = (op: ITransactionOp) => boolean;

/**
 * @summary The contract of every storage backend.
 *
 * @description
 * The coordinator of Storage probes each backend of its chain, initializes
 * the first one that works, and uses only these methods. A backend stores
 * already processed envelopes: it never validates, decrypts or migrates.
 *
 * ```text
 *   probe --> initialize --> write / read / delete / clear / query / count
 *                            beginTransaction --> commit | rollback
 *                            estimateQuota / evict
 *                       --> close
 *   ```
 *
 * @example
 * Example 1: Choosing the first backend that works
 * ```ts
 * for (const backend of chain) {
 *   if ((await backend.probe()).available) { await backend.initialize(); return backend; }
 * }
 * ```
 *
 * @example
 * Example 2: Freeing 5 MB
 * ```ts
 * const removed = await backend.evict(5 * 1024 * 1024, 'lru');
 * ```
 *
 * @template TRaw The type of the stored payload: a string for most backends.
 * @public
 */
export interface IStorageBackend<TRaw = string> {
  /**
   * @summary The kind of the backend.
   */
  readonly kind: TBackendKind;
  /**
   * @summary The strongest transaction that the backend can give.
   * @description A caller can ask for a weaker one, never a stronger one.
   */
  readonly transactionStrength: TTransactionStrength;
  /**
   * @summary Tests the backend with a write, a read and a delete.
   * @description The coordinator calls it one time, before `initialize`.
   * @example
   * Probing
   * ```ts
   * const { available, reason } = await backend.probe();
   * ```
   * @returns {Promise<ICapabilityResult>} Whether the backend works here.
   */
  probe(): Promise<ICapabilityResult>;
  /**
   * @summary Prepares the backend, for example opens its database.
   * @description The coordinator calls it one time, after a successful probe.
   * @example
   * Initializing with a timeout
   * ```ts
   * await backend.initialize(AbortSignal.timeout(5000));
   * ```
   * @param {AbortSignal} [signal] Aborts the initialization.
   * @returns {Promise<void>} Resolves when the backend is ready.
   */
  initialize(signal?: AbortSignal): Promise<void>;
  /**
   * @summary Closes the backend: flushes pending writes and releases connections and locks.
   * @example
   * Closing at teardown
   * ```ts
   * await backend.close();
   * ```
   * @returns {Promise<void>} Resolves when the backend is closed.
   */
  close(): Promise<void>;
  /**
   * @summary Writes an envelope under a key.
   * @example
   * Writing
   * ```ts
   * await backend.write(key, envelope);
   * ```
   * @param {TCanonicalKey} key The key.
   * @param {IStorageEnvelope<TRaw>} envelope The envelope.
   * @param {IWriteOptions} [options] The transaction and the signal of the write.
   * @returns {Promise<void>} Resolves when the write is done, or buffered in a transaction.
   */
  write(
    key: TCanonicalKey,
    envelope: IStorageEnvelope<TRaw>,
    options?: IWriteOptions,
  ): Promise<void>;
  /**
   * @summary Reads the envelope under a key.
   * @description By default, an expired entry is deleted and the result is `null`.
   * @example
   * Reading
   * ```ts
   * const envelope = await backend.read(key);
   * ```
   * @param {TCanonicalKey} key The key.
   * @param {IReadOptions} [options] Expiry handling and the signal of the read.
   * @returns {Promise<IStorageEnvelope<TRaw> | null>} The envelope, or `null` when the key has no entry.
   */
  read(key: TCanonicalKey, options?: IReadOptions): Promise<IStorageEnvelope<TRaw> | null>;
  /**
   * @summary Deletes one entry. A missing key is not an error.
   * @example
   * Deleting
   * ```ts
   * await backend.delete(key);
   * ```
   * @param {TCanonicalKey} key The key.
   * @param {object} [options] The transaction and the signal of the delete.
   * @returns {Promise<void>} Resolves when the delete is done, or buffered in a transaction.
   */
  delete(
    key: TCanonicalKey,
    options?: { transactionId?: string; signal?: AbortSignal },
  ): Promise<void>;
  /**
   * @summary Deletes the entries whose key starts with a prefix, or all entries.
   * @example
   * Clearing one module
   * ```ts
   * await backend.clear('shop:browser:1:cart:');
   * ```
   * @param {string} [prefix] The prefix. Without it, the backend is emptied.
   * @param {object} [options] The signal of the clear.
   * @returns {Promise<void>} Resolves when the entries are deleted.
   */
  clear(prefix?: string, options?: { signal?: AbortSignal }): Promise<void>;
  /**
   * @summary Returns the keys and envelopes that match a query.
   * @example
   * Listing a module
   * ```ts
   * const rows = await backend.query({ prefix: 'shop:browser:1:orders:' });
   * ```
   * @param {IStorageQuery} q The criteria.
   * @param {object} [options] The signal of the query.
   * @returns {Promise<Array<{ key: TCanonicalKey; envelope: IStorageEnvelope<TRaw> }>>} The matching entries.
   */
  query(
    q: IStorageQuery,
    options?: { signal?: AbortSignal },
  ): Promise<Array<{ key: TCanonicalKey; envelope: IStorageEnvelope<TRaw> }>>;
  /**
   * @summary Counts the entries, or the entries under a prefix.
   * @example
   * Counting a module
   * ```ts
   * await backend.count('shop:browser:1:orders:');
   * ```
   * @param {string} [prefix] The prefix. Without it, all entries count.
   * @returns {Promise<number>} The number of entries.
   */
  count(prefix?: string): Promise<number>;
  /**
   * @summary Opens a transaction.
   * @example
   * An atomic batch
   * ```ts
   * const tx = await backend.beginTransaction();
   * ```
   * @param {TTransactionStrength} [strength] The atomicity to ask for.
   * @returns {Promise<ITransaction>} The transaction.
   * @throws {TransactionStrengthError} When the backend cannot give the asked strength.
   */
  beginTransaction(strength?: TTransactionStrength): Promise<ITransaction>;
  /**
   * @summary Tells if a transaction is open, or if one specific transaction is open.
   * @example
   * Waiting until the transactions end
   * ```ts
   * if (backend.isTransactionActive()) await later();
   * ```
   * @param {string} [txId] The id of the transaction.
   * @returns {boolean} `true` when the transaction (or any transaction) is open.
   */
  isTransactionActive(txId?: string): boolean;
  /**
   * @summary Estimates the use and the free space of the backend.
   * @example
   * Checking the quota
   * ```ts
   * const { ratio } = await backend.estimateQuota();
   * ```
   * @returns {Promise<IQuotaEstimate>} The estimate.
   */
  estimateQuota(): Promise<IQuotaEstimate>;
  /**
   * @summary Deletes entries until about `targetBytes` are free.
   * @description Expired entries go first. Then entries with the lowest
   * weight go first, and the policy (or the comparator) breaks ties.
   * @example
   * Freeing 5 MB
   * ```ts
   * const removed = await backend.evict(5 * 1024 * 1024, 'lru');
   * ```
   * @param {number} targetBytes The bytes to free.
   * @param {TEvictionPolicy} policy How to break ties between entries of the same weight.
   * @param {Function} [comparator] The order for the `user` policy: a negative result evicts `a` first.
   * @returns {Promise<number>} The number of entries removed.
   */
  evict(
    targetBytes: number,
    policy: TEvictionPolicy,
    comparator?: (
      a: { key: TCanonicalKey; envelope: IStorageEnvelope<TRaw> },
      b: { key: TCanonicalKey; envelope: IStorageEnvelope<TRaw> },
    ) => number,
  ): Promise<number>;
}

/**
 * @summary A channel to the same Storage subsystem in the other tabs.
 * @internal
 */
export interface IChangeChannel<T> {
  /** Sends a message to the other tabs. */
  post(message: T): void;
  /** Closes the channel. */
  close(): void;
}
