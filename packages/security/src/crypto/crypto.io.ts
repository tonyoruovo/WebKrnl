/**
 * @fileoverview
 * @summary The I/O of `@webkrnl/security`: the workers, the IndexedDB key database and the key URL.
 * @description Every effect outside the process is in this file (conventions, C-09).
 * @author MathAid
 */

import { KEY_STORE, KEY_STORE_CHECK_ID } from './crypto.const';
import { KeyMaterialError } from './crypto.error';
import type { IKeyMaterial } from './crypto.types';

/** @summary Opens the key database, creating the `keys` store. @internal */
export function openDatabase(factory: IDBFactory, name: string): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const open = factory.open(name, 1);
    open.onupgradeneeded = () => open.result.createObjectStore(KEY_STORE, { keyPath: 'id' });
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
}

/**
 * @summary Tells whether this scope can store a `CryptoKey` in the key database.
 * @description
 * WebKit cannot store a `CryptoKey` from a shared worker: the write fails at
 * once with `DataCloneError`, and a read of a stored key never ends (CC-37).
 * The check writes a test key in a transaction and aborts the transaction,
 * so nothing is saved. Run it before the first read.
 * @param {IDBDatabase} database The open key database.
 * @returns {Promise<boolean>} `false` when the write of a `CryptoKey` fails with `DataCloneError`.
 * @throws {DOMException} Any other error of the write.
 * @internal
 */
export async function canStoreCryptoKey(database: IDBDatabase): Promise<boolean> {
  const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 128 }, false, ['encrypt']);
  const tx = database.transaction(KEY_STORE, 'readwrite');
  try {
    tx.objectStore(KEY_STORE).put({ id: KEY_STORE_CHECK_ID, key });
    return true;
  } catch (error) {
    if ((error as DOMException | undefined)?.name === 'DataCloneError') return false;
    throw error;
  } finally {
    tx.abort();
  }
}

/**
 * @summary Tells whether the code runs in a worker (dedicated, shared or service).
 * @returns {boolean} `true` in a worker scope.
 * @internal
 */
export function inWorkerScope(): boolean {
  const scope = globalThis as { WorkerGlobalScope?: abstract new () => unknown };
  return (
    typeof scope.WorkerGlobalScope === 'function' && globalThis instanceof scope.WorkerGlobalScope
  );
}

/** @summary Resolves when an IndexedDB transaction completes. @internal */
export function done(tx: IDBTransaction): Promise<void> {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () =>
      reject(tx.error ?? new DOMException('The key transaction was aborted.', 'AbortError'));
  });
}

/**
 * @summary Gets key material from a URL.
 * @throws {KeyMaterialError} When the request fails, or the response has no `encrypt` key material.
 * @internal
 */
export async function fetchMaterial(
  url: string,
  headers: Readonly<Record<string, string>> | undefined,
): Promise<IKeyMaterial> {
  const response = await fetch(url, { headers, credentials: 'same-origin' });
  if (!response.ok)
    throw new KeyMaterialError(`The key request failed with HTTP ${response.status}.`);
  const material = (await response.json()) as IKeyMaterial;
  if (typeof material?.encrypt !== 'string') {
    throw new KeyMaterialError('The key response has no "encrypt" key material.');
  }
  return material;
}

/**
 * @summary Starts the Crypto processor in a SharedWorker.
 * @param {string} database The key database name. It is part of the worker name.
 * @returns {SharedWorker} The worker.
 * @internal
 */
export function startSharedCryptoWorker(database: string): SharedWorker {
  return new SharedWorker(new URL('./processor/processor.worker.ts', import.meta.url), {
    type: 'module',
    name: `platform-crypto:${database}`,
  });
}

/**
 * @summary Starts the Crypto processor in a dedicated Worker.
 * @returns {Worker} The worker.
 * @internal
 */
export function startDedicatedCryptoWorker(): Worker {
  return new Worker(new URL('./processor/processor.worker.ts', import.meta.url), {
    type: 'module',
  });
}

/**
 * @summary The IndexedDB factory of this context, or `undefined` without one.
 * @returns {IDBFactory | undefined} `indexedDB`.
 * @internal
 */
export function defaultIndexedDB(): IDBFactory | undefined {
  return typeof indexedDB === 'undefined' ? undefined : indexedDB;
}
