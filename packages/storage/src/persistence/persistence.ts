/**
 * @fileoverview
 * @summary A state persistence adapter for the kernel, on the main thread.
 *
 * @description
 * The kernel loads persisted unit state before any subsystem runs, so this
 * adapter cannot use the Storage coordinator. It talks to IndexedDB directly,
 * then falls back to `localStorage`, then to memory
 * (docs/ARCHITECTURE.md §18.2).
 *
 * ```text
 *   new Kernel(units, { persistence: createStatePersistence() })
 *     load(unitId) / save(unitId, state) --> IndexedDB '<database>', store 'state'
 *                                        --> localStorage '<database>:<unitId>' (JSON)
 *                                        --> Map
 *   ```
 *
 * @example
 * Persisting the state of every unit
 * ```ts
 * const kernel = new Kernel(subsystems, { persistence: createStatePersistence() });
 * ```
 *
 * @author MathAid
 */

import type { IPersistedState } from '@webkrnl/core';

import { BACKEND_KIND } from '../storage.const';
import {
  defaultIndexedDB,
  defaultLocalStorage,
  openStateDatabase,
  openStateWebStorage,
} from '../storage.io';
import type { IStore, IStatePersistenceOptions, IStorageStatePersistence } from '../storage.types';

function memory(): IStore {
  const map = new Map<string, IPersistedState<object>>();
  return {
    kind: BACKEND_KIND.MEMORY,
    get: async (id) => map.get(id),
    put: async (id, state) => void map.set(id, structuredClone(state)),
  };
}

/**
 * @summary Makes the state persistence adapter for the kernel's `persistence` option.
 * @description It opens its store on the first `load` or `save`. A store
 * that fails to open is skipped, so the adapter always works.
 * @example
 * Example 1: The default
 * ```ts
 * new Kernel(subsystems, { persistence: createStatePersistence() });
 * ```
 * @example
 * Example 2: Checking where state is kept
 * ```ts
 * const persistence = createStatePersistence();
 * console.log(await persistence.ready()); // 'indexeddb'
 * ```
 * @param {IStatePersistenceOptions} [options] The database and the stores to try.
 * @returns {IStorageStatePersistence} The adapter.
 * @public
 */
export function createStatePersistence(
  options: IStatePersistenceOptions = {},
): IStorageStatePersistence {
  const name = options.database ?? '__platform_state';
  let opened: Promise<IStore> | null = null;
  const open = () =>
    (opened ??= (async () => {
      const factory = options.indexedDB === null ? null : (options.indexedDB ?? defaultIndexedDB());
      if (factory) {
        try {
          return await openStateDatabase(factory, name);
        } catch {
          // A private window or a blocked database: try the next store.
        }
      }
      const local =
        options.localStorage === null ? null : (options.localStorage ?? defaultLocalStorage());
      if (local) {
        try {
          return openStateWebStorage(local, name);
        } catch {
          // No quota, or access is blocked.
        }
      }
      return memory();
    })());

  return {
    async load(unitId) {
      return (await open()).get(unitId);
    },
    async save(unitId, state) {
      await (await open()).put(unitId, state);
    },
    async ready() {
      return (await open()).kind;
    },
  };
}
