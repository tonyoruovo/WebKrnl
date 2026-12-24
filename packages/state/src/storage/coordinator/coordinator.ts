/**
 * @fileoverview
 * @summary The Storage coordinator: the one writer of the origin, with the backends and the pipeline.
 *
 * @description
 * The coordinator is the processor `coordinator` of the Storage subsystem
 * (docs/ARCHITECTURE.md §18.2). It runs in a shared worker, or on the main
 * thread after a failover. It chooses a backend in `setup`, then handles one
 * request at a time, in order.
 *
 * ```text
 *   setup(config)  worker:  indexeddb --> opfs --> cache                 none persistent --> refuse
 *                  virtual: ... --> localstorage --> sessionstorage --> memory
 *                  a worker that cannot evaluate portable functions     --> refuse
 *   handle(req)    fromPortable(req) --> get | set | delete | list | batch | migrate | evict | ...
 *                  set: encode (pipeline) --> backend.write --> trim to maxEntries
 *                  get: backend.read --> decode (pipeline) --> migrated? write back
 *   ```
 *
 * @example
 * Running the coordinator on the main thread
 * ```ts
 * const coordinator = createCoordinator();
 * await coordinator.setup?.({ host: 'virtual' } as IProcessorScope, { namespace, backends: ['memory'], keys: null });
 * await coordinator.handle({ op: 'set', spec, key: 'a', value: 1 }, scope);
 * ```
 *
 * @author MathAid
 */

import {
  defineProcessor,
  canEvaluate,
  fromPortable,
  type IProcessorModule,
  type IProcessorScope,
} from '@webkrnl/core';
import { HOST_KIND } from '@webkrnl/core';
import { KeyStore } from '@webkrnl/security';

import { CacheBackend } from '../backends/cache';
import { IDBBackend } from '../backends/idb';
import { MemoryBackend } from '../backends/memory';
import { OPFSBackend } from '../backends/opfs';
import { LocalStorageBackend, SessionStorageBackend } from '../backends/webstorage';
import { indexModule, reverseKey, indexKeys, valueParts, entryOf } from '../indexes/indexes';
import { buildCanonicalKey } from '../keys/keys';
import { encode, decode } from '../pipeline/pipeline';
import {
  WORKER_CHAIN,
  PERSISTENT_BACKENDS,
  BACKEND_KIND,
  STORAGE_CHANGE_OP,
  STORAGE_REQUEST_OP,
  PAYLOAD_FLAG,
} from '../storage.const';
import { CorruptEntryError, StorageOperationError, StorageSetupError } from '../storage.error';
import { defaultIndexedDB, lockManager } from '../storage.io';
import type {
  TBackendKind,
  TStorageRequest,
  IStorageBackend,
  ICoordinatorOptions,
  ICoordinatorConfig,
  ICollectionSpec,
  TCanonicalKey,
  IStorageEnvelope,
  ICoordinatorStatus,
  IReadResult,
  IListResult,
  IQuotaEstimate,
} from '../storage.types';

/**
 * @summary The backend chain on the main thread.
 * @public
 */
export const MAIN_CHAIN: readonly TBackendKind[] = Object.freeze([
  ...WORKER_CHAIN,
  BACKEND_KIND.LOCALSTORAGE,
  BACKEND_KIND.SESSIONSTORAGE,
  BACKEND_KIND.MEMORY,
]);

/** The requests that do not change data. They take the Web Lock in `shared` mode. */
let readOnlyOps: ReadonlySet<TStorageRequest['op']> | undefined;

/**
 * @summary Returns the requests that do not change data. They take the Web Lock in `shared` mode.
 * @description Created on first use, then kept (C-06).
 * @returns {ReadonlySet<TStorageRequest['op']>} The value.
 */
function readOnly(): ReadonlySet<TStorageRequest['op']> {
  return (readOnlyOps ??= new Set([
    STORAGE_REQUEST_OP.STATUS,
    STORAGE_REQUEST_OP.LIST,
    STORAGE_REQUEST_OP.LOOKUP,
    STORAGE_REQUEST_OP.COUNT,
    STORAGE_REQUEST_OP.ESTIMATE,
  ]));
}

function makeBackend(kind: TBackendKind, database: string): IStorageBackend<unknown> {
  switch (kind) {
    case BACKEND_KIND.INDEXEDDB:
      return new IDBBackend({ dbName: database }) as IStorageBackend<unknown>;
    case BACKEND_KIND.OPFS:
      return new OPFSBackend({ rootDirName: database }) as IStorageBackend<unknown>;
    case BACKEND_KIND.CACHE:
      return new CacheBackend({ cacheName: database }) as IStorageBackend<unknown>;
    case BACKEND_KIND.LOCALSTORAGE:
      return new LocalStorageBackend({ keyPrefix: `${database}:` }) as IStorageBackend<unknown>;
    case BACKEND_KIND.SESSIONSTORAGE:
      return new SessionStorageBackend({ keyPrefix: `${database}:` }) as IStorageBackend<unknown>;
    case BACKEND_KIND.MEMORY:
      return new MemoryBackend();
  }
}

/**
 * @summary Makes the coordinator processor of Storage.
 * @description The worker entry and the virtual host both use it. One
 * request runs at a time, inside a Web Lock where the API exists, so the
 * writes of all tabs apply in one order, also with more than one coordinator.
 * @example
 * The worker entry
 * ```ts
 * serveProcessor(createCoordinator());
 * ```
 * @param {ICoordinatorOptions} [options] The IndexedDB factory of the key store.
 * @returns {IProcessorModule<TStorageRequest, unknown>} The processor.
 * @public
 */
export function createCoordinator(
  options: ICoordinatorOptions = {},
): IProcessorModule<TStorageRequest, unknown> {
  let config: ICoordinatorConfig | null = null;
  let backend: IStorageBackend<unknown> | null = null;
  let probes: Partial<Record<TBackendKind, boolean>> = {};
  let keys: Promise<KeyStore> | null = null;
  let queue: Promise<unknown> = Promise.resolve();
  const factory =
    options.indexedDB === null ? undefined : (options.indexedDB ?? defaultIndexedDB() ?? undefined);

  /**
   * @throws {StorageSetupError} When the Storage coordinator cannot run: it is not set up, it has no backend, it cannot open the keys, or the page forbids portable functions.
   */
  const active = () => {
    if (!backend || !config) throw new StorageSetupError('The Storage coordinator is not set up.');
    return { backend, config };
  };
  const keyOf = (spec: ICollectionSpec, key: string): TCanonicalKey =>
    buildCanonicalKey({ ...active().config.namespace, callingModule: spec.name, actualKey: key });
  const prefixOf = (spec?: ICollectionSpec) => {
    const { domain, platform, platformVersion } = active().config.namespace;
    return `${domain}:${platform}:${platformVersion}:${spec ? `${spec.name}:` : ''}`;
  };
  // The key store opens on first use, and opens again after a failure.
  /**
   * @throws {StorageSetupError} When the Storage coordinator cannot run: it is not set up, it has no backend, it cannot open the keys, or the page forbids portable functions.
   */
  const keyStore = async (needed: boolean): Promise<KeyStore | null> => {
    const source = active().config.keys;
    if (!source) {
      if (needed) throw new StorageSetupError('[storage] Encryption is not configured.');
      return null;
    }
    keys ??= KeyStore.open(source, factory).catch((error: unknown) => {
      keys = null;
      throw error;
    });
    return keys;
  };

  async function write(
    spec: ICollectionSpec,
    key: string,
    value: unknown,
    ttl?: number | null,
    weight?: number,
  ) {
    const store = await keyStore(spec.encrypt);
    const envelope = await encode(value, spec, store, {
      ttl,
      weight,
      backend: active().backend.kind,
    });
    await active().backend.write(keyOf(spec, key), envelope);
    await apply(await indexOps(spec, key, value));
  }

  type Op = { key: TCanonicalKey; envelope?: IStorageEnvelope<unknown> };
  const marker = (spec: ICollectionSpec, payload = ''): IStorageEnvelope<unknown> => ({
    payload: `:${payload}`,
    schema_version: 0,
    written_at: Date.now(),
    expires_at: null,
    weight: spec.weight,
    backend: active().backend.kind,
  });
  const indexSpec = (spec: ICollectionSpec): ICollectionSpec => ({
    ...spec,
    name: indexModule(spec.name),
  });

  /**
   * Returns the operations that make the index entries of one entry match its new value
   * (`undefined` for a delete). It reads the reverse entry, never the old value.
   * A batch passes `pending`: the reverse entries that its earlier operations changed.
   */
  async function indexOps(
    spec: ICollectionSpec,
    key: string,
    value: unknown,
    pending?: Map<TCanonicalKey, string[]>,
  ): Promise<Op[]> {
    const index = indexSpec(spec);
    const reverse = keyOf(index, reverseKey(key));
    const old = pending?.has(reverse)
      ? null
      : await active().backend.read(reverse, { respectTtl: false });
    const before: string[] =
      pending?.get(reverse) ??
      (old && typeof old.payload === 'string'
        ? (JSON.parse(old.payload.slice(1)) as string[])
        : []);
    if (!spec.indexes && before.length === 0) return [];
    const after =
      value === undefined || !spec.indexes
        ? []
        : await indexKeys(spec.indexes, key, value, spec.encrypt ? await keyStore(true) : null);
    const ops: Op[] = [];
    for (const k of before) if (!after.includes(k)) ops.push({ key: keyOf(index, k) });
    for (const k of after)
      if (!before.includes(k)) ops.push({ key: keyOf(index, k), envelope: marker(spec) });
    if (after.length > 0) ops.push({ key: reverse, envelope: marker(spec, JSON.stringify(after)) });
    else if (old || pending?.has(reverse)) ops.push({ key: reverse });
    pending?.set(reverse, after);
    return ops;
  }

  async function apply(ops: readonly Op[], transactionId?: string) {
    for (const { key, envelope } of ops) {
      if (envelope) await active().backend.write(key, envelope, { transactionId });
      else await active().backend.delete(key, { transactionId });
    }
  }

  /** Deletes an entry and its index entries. */
  async function remove(spec: ICollectionSpec, key: string) {
    await active().backend.delete(keyOf(spec, key));
    await apply(await indexOps(spec, key, undefined));
  }

  /** Deletes the oldest entries of a collection above its `maxEntries`. */
  async function trim(spec: ICollectionSpec) {
    if (spec.maxEntries === null) return;
    // Counting is cheap; read the entries only when there are too many.
    if ((await active().backend.count(prefixOf(spec))) <= spec.maxEntries) return;
    const rows = await active().backend.query({ prefix: prefixOf(spec) });
    if (rows.length <= spec.maxEntries) return;
    rows.sort((a, b) => a.envelope.written_at - b.envelope.written_at);
    for (const row of rows.slice(0, rows.length - spec.maxEntries)) {
      await remove(spec, row.key.slice(prefixOf(spec).length));
    }
  }

  async function read(
    spec: ICollectionSpec,
    key: TCanonicalKey,
    envelope: IStorageEnvelope<unknown>,
  ) {
    const flags = typeof envelope.payload === 'string' ? envelope.payload.split(':', 1)[0] : '';
    const store = await keyStore(flags.includes(PAYLOAD_FLAG.ENCRYPTED));
    const decoded = await decode(envelope, spec, store);
    if (decoded.migrated) {
      const fresh = await encode(decoded.value, spec, await keyStore(spec.encrypt), {
        ttl: envelope.expires_at === null ? null : Math.max(0, envelope.expires_at - Date.now()),
        weight: envelope.weight,
        backend: active().backend.kind,
      });
      await active().backend.write(key, fresh);
      await apply(await indexOps(spec, key.slice(prefixOf(spec).length), decoded.value));
    }
    return decoded.value;
  }

  /**
   * @throws {unknown} The error of a call in this function, passed on.
   * @throws {StorageOperationError} When the Storage coordinator got a request with an operation that it does not know.
   */
  async function run(request: TStorageRequest): Promise<unknown> {
    switch (request.op) {
      case STORAGE_REQUEST_OP.STATUS:
        return {
          backend: active().backend.kind,
          probes: { ...probes },
          persistent: PERSISTENT_BACKENDS.includes(active().backend.kind),
          encryption: active().config.keys !== null,
          keyIds: await keyStore(false)
            .then((store) =>
              store ? { encrypt: store.active('encrypt').id, hmac: store.active('hmac').id } : null,
            )
            .catch(() => null),
          locks: lockManager() !== null,
        } satisfies ICoordinatorStatus;
      case STORAGE_REQUEST_OP.GET: {
        const key = keyOf(request.spec, request.key);
        const envelope = await active().backend.read(key);
        if (!envelope) return { found: false } satisfies IReadResult;
        try {
          return {
            found: true,
            value: await read(request.spec, key, envelope),
          } satisfies IReadResult;
        } catch (error) {
          if (!(error instanceof CorruptEntryError)) throw error;
          await remove(request.spec, request.key);
          return { found: false, corrupt: error.message } satisfies IReadResult;
        }
      }
      case STORAGE_REQUEST_OP.SET:
        await write(request.spec, request.key, request.value, request.ttl, request.weight);
        await trim(request.spec);
        return undefined;
      case STORAGE_REQUEST_OP.DELETE:
        await remove(request.spec, request.key);
        return undefined;
      case STORAGE_REQUEST_OP.LIST: {
        const prefix = prefixOf(request.spec);
        const rows = await active().backend.query({ prefix });
        rows.sort((a, b) => a.envelope.written_at - b.envelope.written_at);
        const entries: Array<{ key: string; value?: unknown }> = [];
        const corrupt: string[] = [];
        for (const row of rows) {
          const key = row.key.slice(prefix.length);
          if (request.keysOnly && !request.where) {
            entries.push({ key });
            continue;
          }
          let value: unknown;
          try {
            value = await read(request.spec, row.key, row.envelope);
          } catch (error) {
            if (!(error instanceof CorruptEntryError)) throw error;
            await remove(request.spec, key);
            corrupt.push(key);
            continue;
          }
          if (request.where && !request.where(value, key)) continue;
          entries.push(request.keysOnly ? { key } : { key, value });
        }
        const offset = request.offset ?? 0;
        return {
          entries: entries.slice(offset, offset + (request.limit ?? entries.length)),
          corrupt,
        } satisfies IListResult;
      }
      case STORAGE_REQUEST_OP.LOOKUP: {
        const index = indexSpec(request.spec);
        const parts = await valueParts(
          request.value,
          request.spec.encrypt ? await keyStore(true) : null,
        );
        const found = new Map<string, TCanonicalKey[]>();
        for (const part of parts) {
          const prefix = `${prefixOf(index)}${encodeURIComponent(request.index)}:${part}:`;
          for (const row of await active().backend.query({ prefix })) {
            const key = entryOf(row.key);
            found.set(key, [...(found.get(key) ?? []), row.key]);
          }
        }
        const rows: Array<{ key: string; envelope: IStorageEnvelope<unknown> }> = [];
        for (const [key, markers] of found) {
          const envelope = await active().backend.read(keyOf(request.spec, key));
          if (envelope) {
            rows.push({ key, envelope });
            continue;
          }
          // A stale index entry: the entry expired or was deleted without its index.
          await apply(await indexOps(request.spec, key, undefined));
          await apply(markers.map((marker) => ({ key: marker })));
        }
        rows.sort((a, b) => a.envelope.written_at - b.envelope.written_at);
        const entries: Array<{ key: string; value: unknown }> = [];
        const corrupt: string[] = [];
        for (const row of rows) {
          let value: unknown;
          try {
            value = await read(request.spec, keyOf(request.spec, row.key), row.envelope);
          } catch (error) {
            if (!(error instanceof CorruptEntryError)) throw error;
            await remove(request.spec, row.key);
            corrupt.push(row.key);
            continue;
          }
          // Check the index again, so a stale index entry never gives a wrong result.
          const fn = request.spec.indexes?.[request.index];
          const current = fn ? fn(value) : undefined;
          const values = Array.isArray(current) ? current : [current];
          if (fn && !values.includes(request.value)) {
            await apply(await indexOps(request.spec, row.key, value));
            continue;
          }
          if (request.where && !request.where(value, row.key)) continue;
          entries.push({ key: row.key, value });
        }
        const offset = request.offset ?? 0;
        return {
          entries: entries.slice(offset, offset + (request.limit ?? entries.length)),
          corrupt,
        } satisfies IListResult;
      }
      case STORAGE_REQUEST_OP.REINDEX: {
        await active().backend.clear(prefixOf(indexSpec(request.spec)));
        const prefix = prefixOf(request.spec);
        let indexed = 0;
        for (const row of await active().backend.query({ prefix })) {
          const key = row.key.slice(prefix.length);
          try {
            const value = await read(request.spec, row.key, row.envelope);
            await apply(await indexOps(request.spec, key, value));
            indexed++;
          } catch (error) {
            if (!(error instanceof CorruptEntryError)) throw error;
            await remove(request.spec, key);
          }
        }
        return indexed;
      }
      case STORAGE_REQUEST_OP.COUNT:
        return active().backend.count(prefixOf(request.spec));
      case STORAGE_REQUEST_OP.CLEAR:
        await active().backend.clear(prefixOf(request.spec));
        if (request.spec) await active().backend.clear(prefixOf(indexSpec(request.spec)));
        return undefined;
      case STORAGE_REQUEST_OP.BATCH: {
        // Encode first, so a bad value fails before the transaction opens.
        const prepared: Op[] = [];
        const pending = new Map<TCanonicalKey, string[]>();
        for (const operation of request.operations) {
          const key = keyOf(operation.spec, operation.key);
          if (operation.op === STORAGE_CHANGE_OP.DELETE) {
            prepared.push(
              { key },
              ...(await indexOps(operation.spec, operation.key, undefined, pending)),
            );
            continue;
          }
          const store = await keyStore(operation.spec.encrypt);
          prepared.push({
            key,
            envelope: await encode(operation.value, operation.spec, store, {
              ttl: operation.ttl,
              backend: active().backend.kind,
            }),
          });
          prepared.push(
            ...(await indexOps(operation.spec, operation.key, operation.value, pending)),
          );
        }
        const tx = await active().backend.beginTransaction();
        try {
          await apply(prepared, tx.id);
          await tx.commit();
        } catch (error) {
          if (active().backend.isTransactionActive(tx.id)) await tx.rollback();
          throw error;
        }
        const specs = new Map(request.operations.map((o) => [o.spec.name, o.spec]));
        for (const spec of specs.values()) await trim(spec);
        return undefined;
      }
      case STORAGE_REQUEST_OP.MIGRATE: {
        const rows = await active().backend.query({ prefix: prefixOf(request.spec) });
        let migrated = 0;
        for (const row of rows) {
          if (row.envelope.schema_version >= request.spec.version) continue;
          try {
            await read(request.spec, row.key, row.envelope);
            migrated++;
          } catch (error) {
            if (!(error instanceof CorruptEntryError)) throw error;
            await remove(request.spec, row.key.slice(prefixOf(request.spec).length));
          }
        }
        return migrated;
      }
      case STORAGE_REQUEST_OP.ESTIMATE:
        return active().backend.estimateQuota() satisfies Promise<IQuotaEstimate>;
      case STORAGE_REQUEST_OP.EVICT:
        return active().backend.evict(request.bytes, request.policy, request.comparator);
      case STORAGE_REQUEST_OP.RELOAD_KEYS:
        keys = null;
        await keyStore(false);
        return undefined;
      default:
        throw new StorageOperationError(
          `Unknown Storage operation "${(request as { op: string }).op}".`,
        );
    }
  }

  return defineProcessor<TStorageRequest, unknown>({
    async setup(scope: IProcessorScope, value) {
      config = value as ICoordinatorConfig;
      const inWorker = scope.host !== HOST_KIND.VIRTUAL;
      if (inWorker && !canEvaluate()) {
        throw new StorageSetupError(
          '[storage] This worker cannot evaluate portable functions (CSP).',
        );
      }
      probes = {};
      for (const kind of config.backends ?? (inWorker ? WORKER_CHAIN : MAIN_CHAIN)) {
        try {
          const candidate = makeBackend(kind, config.database);
          const result = await candidate.probe();
          probes[kind] = result.available;
          if (!result.available) continue;
          await candidate.initialize();
          backend = candidate;
          break;
        } catch {
          probes[kind] = false;
        }
      }
      if (!backend) throw new StorageSetupError('[storage] No storage backend is available.');
      if (inWorker && !PERSISTENT_BACKENDS.includes(backend.kind)) {
        await backend.close();
        backend = null;
        throw new StorageSetupError('[storage] This worker has no persistent backend.');
      }
      // A worker that cannot open the keys refuses (WebKit cannot store a CryptoKey from a
      // shared worker). The main thread keeps going, and tries the keys again at first use.
      try {
        await keyStore(false);
      } catch (error) {
        if (!inWorker) return;
        await backend.close();
        backend = null;
        throw new StorageSetupError('[storage] This worker cannot open the keys.', {
          cause: error,
        });
      }
    },

    handle(message) {
      const request = fromPortable<TStorageRequest>(message);
      // One order for every coordinator of the origin (docs/ARCHITECTURE.md §18.3).
      const locks = lockManager();
      const locked = () =>
        locks
          ? locks.request(
              `platform-storage:${active().config.database}`,
              { mode: readOnly().has(request.op) ? 'shared' : 'exclusive' },
              () => run(request),
            )
          : run(request);
      const next = queue.then(locked);
      queue = next.catch(() => undefined);
      return next;
    },

    async teardown() {
      // Requests already in the queue finish first: a write in flight at shutdown is not lost.
      await queue;
      await backend?.close();
      (await keys?.catch(() => null))?.clear();
      backend = null;
      keys = null;
    },
  });
}
