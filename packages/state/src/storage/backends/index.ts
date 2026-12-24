/**
 * @fileoverview
 * @summary The backends of Storage: Cache, IndexedDB, memory, OPFS and Web Storage.
 * @description Named re-exports: this barrel is two levels below `src`, so it cannot use `export *` (C-03).
 * @author MathAid
 */

export {
  CACHE_KEY_NAMESPACE,
  CacheBackend,
  CacheTransaction,
  HDR_BACKEND,
  HDR_EXPIRES_AT,
  HDR_SCHEMA_VERSION,
  HDR_WEIGHT,
  HDR_WRITTEN_AT,
  assertCacheIndexEntry,
  buildResponse,
  canonicalKeyToURL,
  createCacheIndexEntry,
  extractEnvelope,
  getContentLength,
  getExpiresAtFromHeaders,
  isCacheIndexEntry,
  urlToCanonicalKey,
} from './cache';
export type {
  ICacheBackendConfig,
  ICacheIndexEntry,
  ICacheTransaction,
  TCacheBufferedOp,
  TCacheOpKind,
} from './cache';
export {
  DB_VERSION,
  IDBBackend,
  IDBTransaction,
  assertDBRecord,
  collectByWeight,
  collectExpired,
  countPrefix,
  createDBRecord,
  cursorCollectPrefix,
  cursorDeleteMatching,
  idbRequest,
  idbTransactionDone,
  isDBRecord,
  openDatabase,
} from './idb';
export type {
  IDBBackendConfig,
  IDBRecord,
  IIDBTransaction,
  TIDBBufferedOp,
  TIDBOpKind,
} from './idb';
export { MemoryBackend, MemoryTransaction, useMemoryStore } from './memory';
export type { IBufferedOp, IMemoryStore } from './memory';
export {
  AsyncIOAdapterFactory,
  MANIFEST_FILENAME,
  OPFSBackend,
  OPFSTransaction,
  SyncIOAdapterFactory,
  WAL_FILENAME,
  assertManifestEntry,
  base64ToBytes,
  bytesToBase64,
  clearWAL,
  createManifestEntry,
  decodeBytes,
  deleteDataFile,
  detectIOAdapterFactory,
  encodeString,
  isManifestEntry,
  isOPFSExecutionContext,
  keyToFilePath,
  openDataFile,
  readManifest,
  readWAL,
  writeManifest,
  writeWAL,
} from './opfs';
export type {
  IFileIOAdapter,
  IIOAdapterFactory,
  IManifestEntry,
  IOPFSBackendConfig,
  IOPFSTransaction,
  IWALClearOp,
  IWALDeleteOp,
  IWALFile,
  IWALWriteOp,
  TManifest,
  TManifestWire,
  TOPFSExecutionContext,
  TWALOp,
  TWALOpKind,
} from './opfs';
export {
  LocalStorageBackend,
  SessionStorageBackend,
  WebStorageBackend,
  WebStorageTransaction,
  isQuotaRecoveryPolicy,
  isWebStorageKind,
} from './webstorage';
export type {
  IWebStorageConfig,
  IWebStorageTransaction,
  TQuotaRecoveryPolicy,
  TWebStorageBufferedOp,
  TWebStorageKind,
  TWebStorageOpKind,
  TWebStorageSnapshot,
} from './webstorage';
