/**
 * @fileoverview
 * @summary The Storage subsystem: collections, change events and the quota monitor.
 *
 * @description
 * `createStorage` gives the subsystem `storage` (featurized, Tab scope, no
 * required dependency). Its coordinator runs in a shared worker, or on the
 * main thread after a failover (docs/ARCHITECTURE.md §18.2).
 *
 * ```text
 *   collection.set --> coordinator --> change --> collection listeners (this tab)
 *                                             --> BroadcastChannel --> other tabs --> their listeners
 *                                             --> 'storage:changed' (Tab broadcast)
 *   quota monitor --> 'storage:quota' at the warning level; eviction at the critical level
 *   'crypto:keys-changed' --> the coordinator opens the key store again
 *   ```
 *
 * @example
 * Starting Storage
 * ```ts
 * const kernel = new Kernel([createCrypto(), createStorage({ domain: 'shop' })]);
 * await kernel.start();
 * const { commands } = kernel.unit<IStorageControl>(STORAGE_ID).control!;
 * ```
 *
 * @author MathAid
 */

import {
  defineSubsystem,
  toPortable,
  type ISubsystemDefinition,
  type IProcessorDef,
  type IUnitContext,
} from '@webkrnl/core';
import { CRYPTO_ID, CRYPTO_KEYS_CHANGED, type ICryptoControl } from '@webkrnl/crypto';

import { Collection, Batch } from './collection';
import { createCoordinator } from './coordinator';
import { STORAGE_CHANGED, STORAGE_ID, STORAGE_QUOTA, STORAGE_CORRUPT } from './storage.const';
import { KeyMismatchError } from './storage.error';
import type {
  IStorageOptions,
  IStorageData,
  IStorageControl,
  ICoordinatorConfig,
  TStorageRequest,
  IStorageChange,
  ICoordinatorStatus,
  TKeyCheck,
  IQuotaEstimate,
  IQuotaAlert,
  ICollectionHost,
  ICorruptEntry,
  ICollectionDefinition,
  TEvictionPolicy,
} from './storage.types';

/**
 * @summary Makes the Storage subsystem.
 *
 * @example
 * Example 1: An app
 * ```ts
 * const kernel = new Kernel([createCrypto(), createStorage({ domain: 'shop' })], { router: queue.router });
 * ```
 *
 * @example
 * Example 2: A test
 * ```ts
 * const kernel = new Kernel([createStorage({ hosts: ['virtual'], backends: ['memory'], keys: null })]);
 * ```
 *
 * @param {IStorageOptions} [options] The namespace, hosts, backends, keys and quota monitor.
 * @returns {ISubsystemDefinition<IStorageData, IStorageControl>} The definition, for the kernel.
 * @public
 */
export function createStorage(
  options: IStorageOptions = {},
): ISubsystemDefinition<IStorageData, IStorageControl> {
  const database = options.database ?? '__platform_storage';
  const config: ICoordinatorConfig = {
    namespace: {
      domain: options.domain ?? ((typeof location !== 'undefined' && location.hostname) || 'app'),
      platform: options.platform ?? 'browser',
      platformVersion: options.platformVersion ?? 1,
    },
    database,
    keys: options.keys === undefined ? { source: { kind: 'device' } } : options.keys,
    ...(options.backends ? { backends: options.backends } : {}),
  };

  const processor: IProcessorDef<TStorageRequest, unknown> = {
    id: 'coordinator',
    job: 'sink',
    hosts: options.hosts ?? ['shared', 'virtual'],
    config,
    load: async () => createCoordinator(),
    shared: () =>
      new SharedWorker(new URL('./coordinator.worker.ts', import.meta.url), {
        type: 'module',
        name: `platform-storage:${database}`,
      }),
    dedicated: () =>
      new Worker(new URL('./coordinator.worker.ts', import.meta.url), { type: 'module' }),
  };

  // Listeners of each collection. They live as long as the definition.
  const listeners = new Map<string, Set<(change: IStorageChange) => void>>();
  let channel: BroadcastChannel | null = null;
  // Runs the key check while the subsystem runs.
  let checkKeys: (() => Promise<void>) | null = null;

  const deliver = (ctx: IUnitContext<IStorageData>, change: IStorageChange) => {
    const targets =
      change.collection === null ? [...listeners.values()] : [listeners.get(change.collection)];
    for (const set of targets) {
      for (const listener of set ?? []) {
        try {
          listener(change);
        } catch (error) {
          ctx.report(error);
        }
      }
    }
    ctx.port
      .send({ eventId: STORAGE_CHANGED, payload: change })
      .catch((error: unknown) => ctx.report(error));
  };

  const readable = { readable: true } as const;
  return defineSubsystem({
    id: STORAGE_ID,
    scope: 'tab',
    kind: 'featurized',
    processors: [processor],
    requires: [{ target: CRYPTO_ID, kind: 'optional' }],
    subscribes: [CRYPTO_KEYS_CHANGED],
    state: {
      initial: {
        host: null,
        backend: null,
        persistent: false,
        encryption: config.keys !== null,
        probes: {},
        quota: null,
        keyCheck: 'unchecked',
      } as IStorageData,
      policy: {
        host: readable,
        backend: readable,
        persistent: readable,
        encryption: readable,
        probes: readable,
        quota: readable,
        keyCheck: readable,
      },
    },

    async init(ctx) {
      const handle = ctx.processor<TStorageRequest, unknown>('coordinator');
      const syncStatus = async () => {
        const status = (await handle.call({ op: 'status' })) as ICoordinatorStatus;
        ctx.state.update((s) => {
          s.host = handle.status.getSnapshot().host;
          s.backend = status.backend;
          s.persistent = status.persistent;
          s.encryption = status.encryption;
          s.probes = { ...status.probes };
        });
      };
      // A failover changes the host and maybe the backend.
      const stopStatus = handle.status.subscribe(() => {
        if (handle.status.getSnapshot().host)
          syncStatus().catch((error: unknown) => ctx.report(error));
      });
      await syncStatus();

      // The key check (docs/ARCHITECTURE.md §18.3): compare key ids, never key sources.
      checkKeys = async () => {
        const crypto = ctx.dependency<ICryptoControl>(CRYPTO_ID);
        const active = crypto?.views.state.getSnapshot().active;
        let result: TKeyCheck = 'unchecked';
        if (config.keys !== null && active) {
          const status = (await handle.call({ op: 'status' })) as ICoordinatorStatus;
          const ids = status.keyIds;
          result =
            ids && ids.encrypt === active.encrypt && ids.hmac === active.hmac
              ? 'match'
              : 'mismatch';
        }
        const previous = ctx.state.get().keyCheck;
        ctx.state.update((s) => void (s.keyCheck = result));
        if (result === 'mismatch' && previous !== 'mismatch') {
          ctx.report(
            new KeyMismatchError(
              '[storage] Storage and Crypto use different keys. Give createStorage the key source of createCrypto. Encrypted writes are refused.',
            ),
          );
        }
      };
      const stopCrypto = ctx.watch<ICryptoControl>(CRYPTO_ID, () => {
        checkKeys?.().catch((error: unknown) => ctx.report(error));
      });

      if (typeof BroadcastChannel !== 'undefined') {
        channel = new BroadcastChannel(`platform-storage:${database}:${config.namespace.domain}`);
        channel.onmessage = (event: MessageEvent<Omit<IStorageChange, 'remote'>>) =>
          deliver(ctx, { ...event.data, remote: true });
      }

      let timer: ReturnType<typeof setInterval> | undefined;
      if (options.quota !== false) {
        const quota = options.quota ?? {};
        const warning = quota.warning ?? 0.8;
        const critical = quota.critical ?? 0.95;
        const check = async () => {
          const estimate = (await handle.call({ op: 'estimate' })) as IQuotaEstimate;
          ctx.state.update((s) => void (s.quota = { ...estimate }));
          if (estimate.ratio < warning) return;
          let alert: IQuotaAlert = { ...estimate, level: 'warning' };
          if (estimate.ratio >= critical) {
            const total = estimate.used + estimate.available;
            const bytes = Math.ceil(estimate.used - warning * total);
            const freed = (await handle.call({ op: 'evict', bytes, policy: 'lru' })) as number;
            alert = { ...estimate, level: 'critical', freed };
          }
          await ctx.port.send({ eventId: STORAGE_QUOTA, payload: alert, importance: 'HIGH' });
        };
        timer = setInterval(
          () => void check().catch((error: unknown) => ctx.report(error)),
          quota.intervalMs ?? 60_000,
        );
        (timer as { unref?: () => void }).unref?.();
        check().catch((error: unknown) => ctx.report(error));
      }

      return () => {
        stopCrypto();
        checkKeys = null;
        stopStatus();
        clearInterval(timer);
        channel?.close();
        channel = null;
      };
    },

    receive(packet, ctx) {
      if (packet.header.eventId !== CRYPTO_KEYS_CHANGED) return undefined;
      packet.take();
      return ctx
        .processor<TStorageRequest, unknown>('coordinator')
        .call({ op: 'reload-keys' })
        .then(() => checkKeys?.());
    },

    control: (ctx) => {
      const handle = () => ctx.processor<TStorageRequest, unknown>('coordinator');
      const changed = (change: Omit<IStorageChange, 'remote'>) => {
        channel?.postMessage(change);
        deliver(ctx, { ...change, remote: false });
      };
      const host: ICollectionHost = {
        call: (request) => handle().call(request),
        changed,
        corrupt(collection, key, reason) {
          const payload: ICorruptEntry = { collection, key, reason };
          ctx.report(new Error(`[storage] "${collection}:${key}" is corrupt: ${reason}`));
          ctx.port
            .send({ eventId: STORAGE_CORRUPT, payload, importance: 'HIGH' })
            .catch((error: unknown) => ctx.report(error));
        },
        assertWritable(collection, encrypted) {
          if (encrypted && ctx.state.get().keyCheck === 'mismatch') {
            throw new KeyMismatchError(
              `[storage] An encrypted write to "${collection}" is refused: Storage and Crypto use different keys.`,
            );
          }
        },
        listen(collection, listener) {
          let set = listeners.get(collection);
          if (!set) listeners.set(collection, (set = new Set()));
          set.add(listener);
          return () => void set.delete(listener);
        },
      };
      return {
        commands: {
          collection: <T>(definition: ICollectionDefinition<T>) =>
            new Collection<T>(definition, host),
          async batch(build: (batch: Batch) => void) {
            const batch = new Batch();
            build(batch);
            for (const operation of batch.operations) {
              if (operation.op === 'set')
                host.assertWritable(operation.spec.name, operation.spec.encrypt);
            }
            if (batch.operations.length === 0) return;
            await handle().call(
              toPortable({ op: 'batch', operations: batch.operations }) as TStorageRequest,
            );
            for (const operation of batch.operations) {
              changed({ collection: operation.spec.name, key: operation.key, op: operation.op });
            }
          },
          estimate: () => handle().call({ op: 'estimate' }) as Promise<IQuotaEstimate>,
          evict: (bytes: number, policy: TEvictionPolicy = 'lru') =>
            handle().call({ op: 'evict', bytes, policy }) as Promise<number>,
          async clear() {
            await handle().call({ op: 'clear' });
            changed({ collection: null, key: null, op: 'clear' });
          },
        },
        views: { state: ctx.state.readable },
      };
    },
  });
}
