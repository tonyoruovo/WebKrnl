/**
 * @fileoverview
 * @module @webkrnl/storage
 * @summary The public API of `@webkrnl/storage`.
 * @description
 * Re-exports the Storage subsystem ({@linkcode createStorage}), its
 * collections, its coordinator, the pipeline, the state persistence adapter
 * and the five backends (docs/ARCHITECTURE.md §18.2).
 *
 * ```text
 *   @webkrnl/storage
 *   +-- createStorage            the subsystem: id 'storage', featurized, Tab scope
 *   +-- Collection, Batch        the API for callers: get, set, delete, entries, batch, subscribe
 *   +-- createCoordinator        the processor: the backend chain and the pipeline, one writer for the origin
 *   +-- encode, decode           the pipeline: serialize, compress, encrypt + HMAC, migrate
 *   +-- createStatePersistence   the kernel's persistence option
 *   +-- backends                 IndexedDB, OPFS, Cache, Web Storage, memory
 *   +-- canonical keys           <domain>:<platform>:<platformVersion>:<module>:<key>
 *   @webkrnl/storage/worker     the worker entry that serves the coordinator
 *   ```
 *
 * @example
 * Registering Storage
 * ```ts
 * import { createCrypto } from '@webkrnl/crypto';
 * import { createStatePersistence, createStorage } from '@webkrnl/storage';
 *
 * const kernel = new Kernel([createCrypto(), createStorage({ domain: 'shop' })], {
 *   persistence: createStatePersistence(),
 * });
 * ```
 *
 * @example
 * Using it from another subsystem
 * ```ts
 * import type { IStorageControl } from '@webkrnl/storage';
 *
 * const drafts = ctx.dependency<IStorageControl>('storage')?.commands.collection({ name: 'drafts' });
 * ```
 *
 * @author MathAid
 */

export * from './backends';
export { Batch, Collection, specOf } from './collection';
export { MAIN_CHAIN, createCoordinator } from './coordinator';
export { entryOf, indexKeys, indexModule, reverseKey, valueParts } from './indexes';
export { buildCanonicalKey, buildModulePrefix, parseCanonicalKey } from './keys';
export { createStatePersistence } from './persistence';
export { decode, encode } from './pipeline';
export {
  INDEX_MODULE_SUFFIX,
  PERSISTENT_BACKENDS,
  REVERSE_PREFIX,
  STORAGE_CHANGED,
  STORAGE_CORRUPT,
  STORAGE_ID,
  STORAGE_QUOTA,
  WORKER_CHAIN,
} from './storage.const';
export {
  BackendNotReadyError,
  CanonicalKeyError,
  CollectionDefinitionError,
  CorruptEntryError,
  KeyMismatchError,
  StorageOperationError,
  StorageSetupError,
  StorageValidationError,
  StorageValueError,
  TransactionCommitError,
  TransactionSettledError,
  TransactionStrengthError,
  UnknownTransactionError,
} from './storage.error';
export {
  isNil,
  isKeyCheck,
  isUnderlyingPlatform,
  isBackendKind,
  isTransactionStrength,
  isEvictionPolicy,
  isTransactionOpKind,
  isStorageChangeOp,
  isStateStoreKind,
  isQuotaLevel,
  isStorageEnvelope,
  assertStorageEnvelope,
  isStorageChange,
  assertStorageChange,
  isCanonicalKeySegments,
  assertCanonicalKeySegments,
  isReadResult,
  assertReadResult,
  isListResult,
  assertListResult,
  isCorruptEntry,
  assertCorruptEntry,
} from './storage.schema';
export { createStorage } from './storage';
export type {
  TBackendKind,
  TBatchOperation,
  TCanonicalKey,
  ICapabilityResult,
  ICollectionDefinition,
  ICollectionHost,
  ICollectionSpec,
  ICoordinatorConfig,
  ICoordinatorOptions,
  ICoordinatorStatus,
  ICorruptEntry,
  IDecoded,
  IEntriesOptions,
  TEvictionPolicy,
  ICanonicalKeySegments,
  IStorageBackend,
  ITransaction,
  ITransactionOp,
  TTxOpPredicate,
  TIndexFunction,
  TIndexValue,
  TKeyCheck,
  IListResult,
  TMigration,
  INamespace,
  IQuotaAlert,
  IQuotaEstimate,
  IReadOptions,
  IReadResult,
  TSafeParseResult,
  ISchemaLike,
  IStatePersistenceOptions,
  IStorageChange,
  IStorageControl,
  IStorageData,
  IStorageEnvelope,
  IStorageOptions,
  IStorageQuery,
  TStorageRequest,
  IStorageStatePersistence,
  TTransactionOpKind,
  TTransactionStrength,
  TUnderlyingPlatform,
  IWriteOptions,
  TStorageChangeOp,
  TStateStoreKind,
  TQuotaLevel,
} from './storage.types';
export {
  anyNil,
  sizeOf,
  createStorageEnvelope,
  createStorageChange,
  createCanonicalKeySegments,
  createReadResult,
  createListResult,
  createCorruptEntry,
} from './storage.utils';
