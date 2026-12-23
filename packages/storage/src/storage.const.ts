/**
 * @fileoverview
 * @summary The constants of `@webkrnl/storage`.
 * @author MathAid
 */

import { namedValues } from '@webkrnl/core';

import type { TBackendKind } from './storage.types';

/**
 * @summary The backends that keep data after a reload.
 * @public
 */
export const PERSISTENT_BACKENDS: readonly TBackendKind[] = Object.freeze([
  'indexeddb',
  'opfs',
  'cache',
  'localstorage',
]);

/**
 * @summary The backend chain in a worker.
 * @public
 */
export const WORKER_CHAIN: readonly TBackendKind[] = Object.freeze(['indexeddb', 'opfs', 'cache']);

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

/**
 * @summary Every key check.
 * @description The values of {@linkcode TKeyCheck}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isKeyCheck} to test a value.
 * @constant
 * @internal
 */
export const KEY_CHECKS = Object.freeze(['match', 'mismatch', 'unchecked'] as const);

/**
 * @summary The values of `KEY_CHECKS`, by name (C-06).
 * @description Code reads a value by its name, for example `KEY_CHECK.MATCH`,
 * in place of the string. The object is frozen.
 * @constant
 * @internal
 */
export const KEY_CHECK = namedValues(KEY_CHECKS);

/**
 * @summary Every underlying platform.
 * @description The values of {@linkcode TUnderlyingPlatform}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isUnderlyingPlatform} to test a value.
 * @constant
 * @internal
 */
export const UNDERLYING_PLATFORMS = Object.freeze([
  'android',
  'ios',
  'win',
  'unix',
  'mac',
  'safari',
  'chrome',
  'edge',
  'firefox',
  'opera',
  'browser',
  'iot',
] as const);

/**
 * @summary Every backend kind.
 * @description The values of {@linkcode TBackendKind}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isBackendKind} to test a value.
 * @constant
 * @internal
 */
export const BACKEND_KINDS = Object.freeze([
  'indexeddb',
  'localstorage',
  'sessionstorage',
  'memory',
  'opfs',
  'cache',
] as const);

/**
 * @summary The values of `BACKEND_KINDS`, by name (C-06).
 * @description Code reads a value by its name, for example `BACKEND_KIND.INDEXEDDB`,
 * in place of the string. The object is frozen.
 * @constant
 * @internal
 */
export const BACKEND_KIND = namedValues(BACKEND_KINDS);

/**
 * @summary Every transaction strength.
 * @description The values of {@linkcode TTransactionStrength}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isTransactionStrength} to test a value.
 * @constant
 * @internal
 */
export const TRANSACTION_STRENGTHS = Object.freeze([
  'serializable',
  'compensating',
  'best-effort',
] as const);

/**
 * @summary The values of `TRANSACTION_STRENGTHS`, by name (C-06).
 * @description Code reads a value by its name, for example `TRANSACTION_STRENGTH.SERIALIZABLE`,
 * in place of the string. The object is frozen.
 * @constant
 * @internal
 */
export const TRANSACTION_STRENGTH = namedValues(TRANSACTION_STRENGTHS);

/**
 * @summary Every eviction policy.
 * @description The values of {@linkcode TEvictionPolicy}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isEvictionPolicy} to test a value.
 * @constant
 * @internal
 */
export const EVICTION_POLICIES = Object.freeze(['lru', 'lfu', 'fifo', 'user'] as const);

/**
 * @summary The values of `EVICTION_POLICIES`, by name (C-06).
 * @description Code reads a value by its name, for example `EVICTION_POLICY.LRU`,
 * in place of the string. The object is frozen.
 * @constant
 * @internal
 */
export const EVICTION_POLICY = namedValues(EVICTION_POLICIES);

/**
 * @summary Every transaction op kind.
 * @description The values of {@linkcode TTransactionOpKind}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isTransactionOpKind} to test a value.
 * @constant
 * @internal
 */
export const TRANSACTION_OP_KINDS = Object.freeze(['write', 'delete', 'clear'] as const);

/**
 * @summary The values of `TRANSACTION_OP_KINDS`, by name (C-06).
 * @description Code reads a value by its name, for example `TRANSACTION_OP_KIND.WRITE`,
 * in place of the string. The object is frozen.
 * @constant
 * @internal
 */
export const TRANSACTION_OP_KIND = namedValues(TRANSACTION_OP_KINDS);

/**
 * @summary Every storage change op.
 * @description The values of {@linkcode TStorageChangeOp}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isStorageChangeOp} to test a value.
 * @constant
 * @internal
 */
export const STORAGE_CHANGE_OPS = Object.freeze(['set', 'delete', 'clear'] as const);

/**
 * @summary The values of `STORAGE_CHANGE_OPS`, by name (C-06).
 * @description Code reads a value by its name, for example `STORAGE_CHANGE_OP.SET`,
 * in place of the string. The object is frozen.
 * @constant
 * @internal
 */
export const STORAGE_CHANGE_OP = namedValues(STORAGE_CHANGE_OPS);

/**
 * @summary Every state store kind.
 * @description The values of {@linkcode TStateStoreKind}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isStateStoreKind} to test a value.
 * @constant
 * @internal
 */
export const STATE_STORE_KINDS = Object.freeze(['indexeddb', 'localstorage', 'memory'] as const);

/**
 * @summary Every quota level.
 * @description The values of {@linkcode TQuotaLevel}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isQuotaLevel} to test a value.
 * @constant
 * @internal
 */
export const QUOTA_LEVELS = Object.freeze(['warning', 'critical'] as const);

/**
 * @summary The id of the Storage coordinator processor.
 * @constant
 * @internal
 */
export const COORDINATOR_PROCESSOR_ID = 'coordinator';

/**
 * @summary The number of bytes in one mebibyte (1024 × 1024).
 * @constant
 * @internal
 */
export const BYTES_PER_MIB = 1024 * 1024;

/**
 * @summary The marker that a backend writes and reads back to test that it works.
 * @description The IndexedDB backend also names its probe database and store with it.
 * @constant
 * @internal
 */
export const PROBE = 'probe';

/**
 * @summary The operations of a coordinator request, by name (C-06): the `op` of a `TStorageRequest`.
 * @constant
 * @internal
 */
export const STORAGE_REQUEST_OP = namedValues([
  'status',
  'get',
  'set',
  'delete',
  'list',
  'lookup',
  'reindex',
  'count',
  'clear',
  'batch',
  'migrate',
  'estimate',
  'evict',
  'reload-keys',
] as const);

/**
 * @summary The IndexedDB transaction modes that Storage opens, by name (C-06).
 * @constant
 * @internal
 */
export const IDB_MODE = namedValues(['readonly', 'readwrite'] as const);

/**
 * @summary The flags at the start of a stored payload (`<flags>:<data>`).
 * @description `ENCRYPTED` says that the data is encrypted with the keys of Storage.
 * @constant
 * @internal
 */
export const PAYLOAD_FLAG = Object.freeze({ ENCRYPTED: 'e' } as const);
