export { LocalStorageBackend } from './localstorage.backend';
export { SessionStorageBackend } from './sessionstorage.backend';
export { WebStorageBackend } from './webstorage.backend';
export { WebStorageTransaction } from './webstorage.transaction';
export type {
  IWebStorageTransaction,
  TWebStorageBufferedOp,
  IWebStorageConfig,
  TWebStorageKind,
  TWebStorageOpKind,
  TWebStorageSnapshot,
} from './webstorage.types';
export { isWebStorageKind } from './webstorage.schema';
