/**
 * @fileoverview
 * @summary Collections: the API of Storage for callers, on the main thread.
 *
 * @description
 * A collection is a named group of values with one schema. The caller's
 * realm validates every value with the schema, before a write and after a
 * read, so refinements and transforms always apply. The coordinator does the
 * rest (docs/ARCHITECTURE.md §18.2).
 *
 * ```text
 *   collection.set(key, value) --> schema.safeParse --> toPortable --> coordinator 'set'  --> change event
 *   collection.get(key)        <-- schema.safeParse <-- value      <-- coordinator 'get'
 *   ```
 *
 * @example
 * A cart
 * ```ts
 * const cart = commands.collection({ name: 'cart', schema: z.array(z.string()) });
 * await cart.set('items', ['tea']);
 * await cart.get('items'); // ['tea']
 * ```
 *
 * @author MathAid
 */

import { toPortable } from '@webkrnl/core';

import { TRANSACTION_OP_KIND, STORAGE_CHANGE_OP, STORAGE_REQUEST_OP } from '../storage.const';
import { CollectionDefinitionError, StorageValidationError } from '../storage.error';
import type {
  ICollectionSpec,
  ISchemaLike,
  ICollectionHost,
  ICollectionDefinition,
  TIndexFunction,
  TStorageRequest,
  IReadResult,
  IEntriesOptions,
  IListResult,
  TIndexValue,
  IStorageChange,
  TBatchOperation,
} from '../storage.types';

const specs = new WeakMap<object, ICollectionSpec>();

/**
 * @summary Returns the spec of a collection, for a batch.
 * @example
 * In a batch
 * ```ts
 * operations.push({ op: 'delete', spec: specOf(cart), key: 'items' });
 * ```
 * @param {Collection<unknown>} collection The collection.
 * @returns {ICollectionSpec} The spec.
 * @public
 * @throws {CollectionDefinitionError} When a collection definition is not valid, or a collection or an index is not known.
 */
export function specOf(collection: Collection<unknown>): ICollectionSpec {
  const spec = specs.get(collection);
  if (!spec)
    throw new CollectionDefinitionError('[storage] Not a collection of this Storage subsystem.');
  return spec;
}

/**
 * @summary A named group of values with one schema. `commands.collection(definition)` makes it.
 *
 * @example
 * Example 1: Read and write
 * ```ts
 * const prefs = commands.collection({ name: 'prefs', schema: Prefs });
 * await prefs.set('main', { theme: 'dark' });
 * (await prefs.get('main'))?.theme; // 'dark'
 * ```
 *
 * @example
 * Example 2: React to changes from every tab
 * ```ts
 * prefs.subscribe((change) => change.key === 'main' && applyTheme());
 * ```
 *
 * @template T The type of the values.
 * @public
 */
export class Collection<T> {
  /**
   * @summary The name of the collection.
   */
  readonly name: string;
  readonly #schema: ISchemaLike<T> | undefined;
  readonly #spec: ICollectionSpec;
  readonly #host: ICollectionHost;

  /**
   * @summary Makes a collection. Use `commands.collection(definition)` instead.
   * @param {ICollectionDefinition<T>} definition The definition.
   * @param {ICollectionHost} host The Storage subsystem.
   * @throws {CollectionDefinitionError} When a collection definition is not valid, or a collection or an index is not known.
   */
  constructor(definition: ICollectionDefinition<T>, host: ICollectionHost) {
    if (!/^[\w.-]+$/.test(definition.name)) {
      throw new CollectionDefinitionError(
        `[storage] The collection name "${definition.name}" may use only letters, digits, "_", "." and "-".`,
      );
    }
    for (const index of Object.keys(definition.indexes ?? {})) {
      if (!/^[\w.-]+$/.test(index)) {
        throw new CollectionDefinitionError(
          `[storage] The index name "${index}" may use only letters, digits, "_", "." and "-".`,
        );
      }
    }
    this.name = definition.name;
    this.#schema = definition.schema;
    this.#host = host;
    this.#spec = {
      name: definition.name,
      version: definition.version ?? 1,
      ttl: definition.ttl ?? null,
      weight: definition.weight ?? 1,
      encrypt: definition.encrypt ?? false,
      compress: definition.compress ?? false,
      maxEntries: definition.maxEntries ?? null,
      ...(definition.serialize
        ? { serialize: definition.serialize as (value: unknown) => string }
        : {}),
      ...(definition.deserialize ? { deserialize: definition.deserialize } : {}),
      ...(definition.migrations ? { migrations: definition.migrations } : {}),
      ...(definition.indexes
        ? { indexes: definition.indexes as Readonly<Record<string, TIndexFunction>> }
        : {}),
    };
    specs.set(this, this.#spec);
  }

  /**
   * @summary Validates a value with the schema of the collection.
   * @example
   * Validating before a batch
   * ```ts
   * const valid = cart.validate('items', ['tea']);
   * ```
   * @param {string} key The key, for the error message.
   * @param {unknown} value The value.
   * @returns {T} The valid value. A schema with transforms can change it.
   * @throws {StorageValidationError} When the value does not match.
   */
  validate(key: string, value: unknown): T {
    if (!this.#schema) return value as T;
    const result = this.#schema.safeParse(value);
    if (!result.success) throw new StorageValidationError(this.name, key, result.error);
    return result.data;
  }

  async #call<R>(request: TStorageRequest): Promise<R> {
    return (await this.#host.call(toPortable(request) as TStorageRequest)) as R;
  }

  /**
   * @summary Reads a value.
   * @description A corrupt entry, or a value that fails the schema, gives
   * `undefined` and a `storage:corrupt` broadcast.
   * @example
   * Reading
   * ```ts
   * const items = (await cart.get('items')) ?? [];
   * ```
   * @param {string} key The key.
   * @returns {Promise<T | undefined>} The value, or `undefined` when there is none.
   */
  async get(key: string): Promise<T | undefined> {
    const result = await this.#call<IReadResult>({
      op: STORAGE_REQUEST_OP.GET,
      spec: this.#spec,
      key,
    });
    if (result.corrupt) this.#host.corrupt(this.name, key, result.corrupt);
    if (!result.found) return undefined;
    try {
      return this.validate(key, result.value);
    } catch (error) {
      this.#host.corrupt(this.name, key, (error as Error).message);
      return undefined;
    }
  }

  /**
   * @summary Writes a value.
   * @example
   * Writing with a time to live
   * ```ts
   * await cart.set('items', ['tea'], { ttl: 24 * 60 * 60 * 1000 });
   * ```
   * @param {string} key The key.
   * @param {T} value The value.
   * @param {object} [options] The time to live and the eviction weight of this write.
   * @returns {Promise<void>} Resolves when the value is stored.
   * @throws {StorageValidationError} When the value does not match the schema.
   */
  async set(
    key: string,
    value: T,
    options: { ttl?: number | null; weight?: number } = {},
  ): Promise<void> {
    const valid = this.validate(key, value);
    this.#host.assertWritable(this.name, this.#spec.encrypt);
    await this.#call({
      op: STORAGE_CHANGE_OP.SET,
      spec: this.#spec,
      key,
      value: valid,
      ...options,
    });
    this.#host.changed({ collection: this.name, key, op: STORAGE_CHANGE_OP.SET });
  }

  /**
   * @summary Deletes a value. A missing key is not an error.
   * @example
   * Deleting
   * ```ts
   * await cart.delete('items');
   * ```
   * @param {string} key The key.
   * @returns {Promise<void>} Resolves when the value is deleted.
   */
  async delete(key: string): Promise<void> {
    await this.#call({ op: TRANSACTION_OP_KIND.DELETE, spec: this.#spec, key });
    this.#host.changed({ collection: this.name, key, op: STORAGE_CHANGE_OP.DELETE });
  }

  /**
   * @summary Tells if a key has a value.
   * @example
   * Checking
   * ```ts
   * if (!(await cart.has('items'))) await cart.set('items', []);
   * ```
   * @param {string} key The key.
   * @returns {Promise<boolean>} `true` when the key has a readable value.
   */
  async has(key: string): Promise<boolean> {
    return (await this.get(key)) !== undefined;
  }

  /**
   * @summary Returns the entries, oldest write first.
   * @description Entries that fail the schema are left out and announced as corrupt.
   * @example
   * The open orders
   * ```ts
   * const open = await orders.entries({ where: (order) => order.status === 'open' });
   * ```
   * @param {IEntriesOptions<T>} [options] A filter and a page.
   * @returns {Promise<Array<{ key: string; value: T }>>} The entries.
   */
  async entries(options: IEntriesOptions<T> = {}): Promise<Array<{ key: string; value: T }>> {
    const result = await this.#call<IListResult>({
      op: STORAGE_REQUEST_OP.LIST,
      spec: this.#spec,
      where: options.where as ((value: unknown, key: string) => boolean) | undefined,
      limit: options.limit,
      offset: options.offset,
    });
    return this.#accept(result);
  }

  /**
   * @summary Returns the entries whose index has a value, oldest write first.
   * @description It reads only the matching entries, not the whole collection.
   * @example
   * The open orders
   * ```ts
   * const open = await orders.lookup('status', 'open', { limit: 20 });
   * ```
   * @param {string} index The name of the index.
   * @param {TIndexValue} value The value to find.
   * @param {IEntriesOptions<T>} [options] A filter and a page.
   * @returns {Promise<Array<{ key: string; value: T }>>} The entries.
   * @throws {CollectionDefinitionError} When the collection has no index with this name.
   */
  async lookup(
    index: string,
    value: TIndexValue,
    options: IEntriesOptions<T> = {},
  ): Promise<Array<{ key: string; value: T }>> {
    if (!this.#spec.indexes?.[index]) {
      throw new CollectionDefinitionError(
        `[storage] The collection "${this.name}" has no index "${index}".`,
      );
    }
    const result = await this.#call<IListResult>({
      op: STORAGE_REQUEST_OP.LOOKUP,
      spec: this.#spec,
      index,
      value,
      where: options.where as ((value: unknown, key: string) => boolean) | undefined,
      limit: options.limit,
      offset: options.offset,
    });
    return this.#accept(result);
  }

  /**
   * @summary Builds all index entries again. Call it after a change to the index functions.
   * @example
   * After a new index
   * ```ts
   * await orders.reindex(); // 120
   * ```
   * @returns {Promise<number>} The number of entries indexed.
   */
  reindex(): Promise<number> {
    return this.#call<number>({ op: STORAGE_REQUEST_OP.REINDEX, spec: this.#spec });
  }

  /** Validates the entries of a list result, and announces the corrupt ones. */
  #accept(result: IListResult): Array<{ key: string; value: T }> {
    for (const key of result.corrupt) {
      this.#host.corrupt(this.name, key, 'The entry does not decode.');
    }
    const entries: Array<{ key: string; value: T }> = [];
    for (const entry of result.entries) {
      try {
        entries.push({ key: entry.key, value: this.validate(entry.key, entry.value) });
      } catch (error) {
        this.#host.corrupt(this.name, entry.key, (error as Error).message);
      }
    }
    return entries;
  }

  /**
   * @summary Returns the keys, oldest write first.
   * @example
   * Listing
   * ```ts
   * await cart.keys(); // ['items', 'coupon']
   * ```
   * @returns {Promise<string[]>} The keys.
   */
  async keys(): Promise<string[]> {
    const result = await this.#call<IListResult>({
      op: STORAGE_REQUEST_OP.LIST,
      spec: this.#spec,
      keysOnly: true,
    });
    return result.entries.map((entry) => entry.key);
  }

  /**
   * @summary Counts the entries.
   * @example
   * Counting
   * ```ts
   * await orders.count(); // 12
   * ```
   * @returns {Promise<number>} The number of entries.
   */
  count(): Promise<number> {
    return this.#call<number>({ op: STORAGE_REQUEST_OP.COUNT, spec: this.#spec });
  }

  /**
   * @summary Deletes every entry of the collection.
   * @example
   * Clearing at sign-out
   * ```ts
   * await cart.clear();
   * ```
   * @returns {Promise<void>} Resolves when the entries are deleted.
   */
  async clear(): Promise<void> {
    await this.#call({ op: TRANSACTION_OP_KIND.CLEAR, spec: this.#spec });
    this.#host.changed({ collection: this.name, key: null, op: STORAGE_CHANGE_OP.CLEAR });
  }

  /**
   * @summary Migrates every old entry to the version of the collection now, not at the next read.
   * @example
   * Migrating after an update
   * ```ts
   * const changed = await drafts.migrate();
   * ```
   * @returns {Promise<number>} The number of entries migrated.
   */
  migrate(): Promise<number> {
    return this.#call<number>({ op: STORAGE_REQUEST_OP.MIGRATE, spec: this.#spec });
  }

  /**
   * @summary Listens to the changes of the collection, from this tab and other tabs.
   * @example
   * Rendering again
   * ```ts
   * const stop = cart.subscribe(() => renderCart());
   * ```
   * @param {Function} listener Gets each change.
   * @returns {() => void} Stops listening.
   */
  subscribe(listener: (change: IStorageChange) => void): () => void {
    return this.#host.listen(this.name, listener);
  }
}

/**
 * @summary Collects the operations of a batch. `commands.batch(build)` gives it.
 * @example
 * Example 1: Move an item
 * ```ts
 * await commands.batch((batch) => {
 *   batch.delete(wishlist, 'tea');
 *   batch.set(cart, 'tea', { quantity: 1 });
 * });
 * ```
 * @example
 * Example 2: Validation happens at once
 * ```ts
 * batch.set(cart, 'x', 'bad value'); // throws StorageValidationError
 * ```
 * @public
 */
export class Batch {
  /**
   * @summary The operations, in order.
   */
  readonly operations: TBatchOperation[] = [];

  /**
   * @summary Adds a write. The value is validated at once.
   * @example
   * Adding
   * ```ts
   * batch.set(cart, 'items', ['tea']);
   * ```
   * @param {Collection<T>} collection The collection.
   * @param {string} key The key.
   * @param {T} value The value.
   * @param {object} [options] The time to live of this write.
   * @returns {this} The batch, for chaining.
   * @throws {StorageValidationError} When the value does not match the schema.
   */
  set<T>(
    collection: Collection<T>,
    key: string,
    value: T,
    options: { ttl?: number | null } = {},
  ): this {
    const valid = collection.validate(key, value);
    this.operations.push({
      op: STORAGE_CHANGE_OP.SET,
      spec: specOf(collection),
      key,
      value: valid,
      ...options,
    });
    return this;
  }

  /**
   * @summary Adds a delete.
   * @example
   * Adding
   * ```ts
   * batch.delete(cart, 'coupon');
   * ```
   * @param {Collection<unknown>} collection The collection.
   * @param {string} key The key.
   * @returns {this} The batch, for chaining.
   */
  delete(collection: Collection<unknown>, key: string): this {
    this.operations.push({ op: TRANSACTION_OP_KIND.DELETE, spec: specOf(collection), key });
    return this;
  }
}
