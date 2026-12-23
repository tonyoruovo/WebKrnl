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
 * @summary Every eviction policy.
 * @description The values of {@linkcode TEvictionPolicy}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isEvictionPolicy} to test a value.
 * @constant
 * @internal
 */
export const EVICTION_POLICIES = Object.freeze(['lru', 'lfu', 'fifo', 'user'] as const);

/**
 * @summary Every transaction op kind.
 * @description The values of {@linkcode TTransactionOpKind}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isTransactionOpKind} to test a value.
 * @constant
 * @internal
 */
export const TRANSACTION_OP_KINDS = Object.freeze(['write', 'delete', 'clear'] as const);

/**
 * @summary Every storage change op.
 * @description The values of {@linkcode TStorageChangeOp}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isStorageChangeOp} to test a value.
 * @constant
 * @internal
 */
export const STORAGE_CHANGE_OPS = Object.freeze(['set', 'delete', 'clear'] as const);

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
