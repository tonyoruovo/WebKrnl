/**
 * @fileoverview
 * @summary The I/O of `@webkrnl/storage`: the coordinator workers, the change channel, timers, Web Locks, the browser stores and the quota estimate.
 * @description Every effect outside the process is in this file (conventions, C-09).
 * A function that starts something returns the function that stops it.
 * Each backend has its own I/O file (`backends/<kind>/<kind>.io.ts`).
 * A backend class works only on the handles that its I/O file opens.
 * @author MathAid
 */

import type { IPersistedState } from '@webkrnl/core';

import type { IChangeChannel, IStore } from './storage.types';

/**
 * @summary The host name of the page, or `undefined` outside a page.
 * @returns {string | undefined} `location.hostname`, if it is not empty.
 * @internal
 */
export function pageHostname(): string | undefined {
  return (typeof location !== 'undefined' && location.hostname) || undefined;
}

/**
 * @summary Starts the coordinator in a SharedWorker.
 * @param {string} database The database name. It is part of the worker name.
 * @returns {SharedWorker} The worker.
 * @internal
 */
export function startSharedCoordinator(database: string): SharedWorker {
  return new SharedWorker(new URL('./coordinator.worker.ts', import.meta.url), {
    type: 'module',
    name: `platform-storage:${database}`,
  });
}

/**
 * @summary Starts the coordinator in a dedicated Worker.
 * @returns {Worker} The worker.
 * @internal
 */
export function startDedicatedCoordinator(): Worker {
  return new Worker(new URL('./coordinator.worker.ts', import.meta.url), { type: 'module' });
}

/**
 * @summary Opens a `BroadcastChannel`, or returns `null` where it does not exist.
 * @param {string} name The channel name.
 * @param {(message: T) => void} receive Gets each message of the other tabs.
 * @returns {IChangeChannel<T> | null} The channel. Its `close` is the cleanup.
 * @internal
 */
export function openChangeChannel<T>(
  name: string,
  receive: (message: T) => void,
): IChangeChannel<T> | null {
  if (typeof BroadcastChannel === 'undefined') return null;
  const channel = new BroadcastChannel(name);
  channel.onmessage = (event: MessageEvent<T>) => receive(event.data);
  return {
    post: (message) => channel.postMessage(message),
    close: () => channel.close(),
  };
}

/**
 * @summary Calls a function at a fixed interval. A Node timer does not keep the process alive.
 * @param {number} ms The interval, in milliseconds.
 * @param {() => void} tick The function.
 * @returns {() => void} Stops the interval.
 * @internal
 */
export function every(ms: number, tick: () => void): () => void {
  const timer = setInterval(tick, ms);
  (timer as { unref?: () => void }).unref?.();
  return () => clearInterval(timer);
}

/**
 * @summary The Web Locks API, or `null` where it does not exist.
 * @returns {LockManager | null} `navigator.locks`.
 * @internal
 */
export function lockManager(): LockManager | null {
  return (typeof navigator !== 'undefined' && navigator.locks) || null;
}

/**
 * @summary The IndexedDB factory of this context, or `null` without one.
 * @returns {IDBFactory | null} `indexedDB`.
 * @internal
 */
export function defaultIndexedDB(): IDBFactory | null {
  return typeof indexedDB === 'undefined' ? null : indexedDB;
}

/**
 * @summary The `localStorage` of this context, or `null` without one.
 * @returns {Storage | null} `localStorage`.
 * @internal
 */
export function defaultLocalStorage(): Storage | null {
  return typeof localStorage === 'undefined'
    ? null
    : ((localStorage as Storage | undefined) ?? null);
}

/**
 * @summary The storage estimate of the origin, from the StorageManager API.
 * @returns {Promise<StorageEstimate>} `navigator.storage.estimate()`.
 * @throws {TypeError} If the StorageManager API does not exist. The callers use a fallback.
 * @internal
 */
export function estimateStorage(): Promise<StorageEstimate> {
  return navigator.storage.estimate();
}

const request = <T>(r: IDBRequest<T>) =>
  new Promise<T>((resolve, reject) => {
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });

/**
 * @summary Opens the IndexedDB store of the state persistence adapter.
 * @param {IDBFactory} factory The IndexedDB factory.
 * @param {string} name The database name.
 * @returns {Promise<IStore>} The store, with the object store `state`.
 * @throws {DOMException} If the database does not open.
 * @internal
 */
export async function openStateDatabase(factory: IDBFactory, name: string): Promise<IStore> {
  const open = factory.open(name, 1);
  open.onupgradeneeded = () => open.result.createObjectStore('state');
  const db = await request(open);
  const store = (mode: IDBTransactionMode) => db.transaction('state', mode).objectStore('state');
  return {
    kind: 'indexeddb',
    get: (id) => request(store('readonly').get(id)) as Promise<IPersistedState<object> | undefined>,
    put: async (id, state) => void (await request(store('readwrite').put(state, id))),
  };
}

/**
 * @summary Opens a Web Storage store of the state persistence adapter, after a write test.
 * @param {Storage} storage The Web Storage area.
 * @param {string} prefix The key prefix (the database name).
 * @returns {IStore} The store. Each state is JSON at `<prefix>:<unitId>`.
 * @throws {DOMException} If the write test fails (no quota, or access is blocked).
 * @internal
 */
export function openStateWebStorage(storage: Storage, prefix: string): IStore {
  const probe = `${prefix}:__probe__`;
  storage.setItem(probe, '1');
  storage.removeItem(probe);
  return {
    kind: 'localstorage',
    async get(id) {
      const text = storage.getItem(`${prefix}:${id}`);
      return text === null ? undefined : (JSON.parse(text) as IPersistedState<object>);
    },
    async put(id, state) {
      storage.setItem(`${prefix}:${id}`, JSON.stringify(state));
    },
  };
}
