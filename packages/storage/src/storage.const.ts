/**
 * @fileoverview
 * @summary The constants of `@webkrnl/storage`.
 * @author MathAid
 */

import type { TBackendKind } from './storage.types';

/**
 * @summary The backends that keep data after a reload.
 * @public
 */
export const PERSISTENT_BACKENDS: readonly TBackendKind[] = [
  'indexeddb',
  'opfs',
  'cache',
  'localstorage',
];

/**
 * @summary The backend chain in a worker.
 * @public
 */
export const WORKER_CHAIN: readonly TBackendKind[] = ['indexeddb', 'opfs', 'cache'];

/**
 * @summary The suffix of the reserved module that keeps the index entries of a collection.
 * @public
 */
export const INDEX_MODULE_SUFFIX = '~index';

/**
 * @summary The first part of the key of a reverse entry.
 * @public
 */
export const REVERSE_PREFIX = '@:';

/** @internal */
export const SEP = ':';

/**
 * @summary The id of the Storage subsystem.
 * @public
 */
export const STORAGE_ID = 'storage';

/**
 * @summary The Tab broadcast after each change to stored data. The payload is a {@linkcode IStorageChange}.
 * @public
 */
export const STORAGE_CHANGED = 'storage:changed';

/**
 * @summary The Tab broadcast when the use of storage reaches the warning level. The payload is a {@linkcode IQuotaAlert}.
 * @public
 */
export const STORAGE_QUOTA = 'storage:quota';

/**
 * @summary The Tab broadcast when an entry cannot be read. The payload is a {@linkcode ICorruptEntry}.
 * @public
 */
export const STORAGE_CORRUPT = 'storage:corrupt';
