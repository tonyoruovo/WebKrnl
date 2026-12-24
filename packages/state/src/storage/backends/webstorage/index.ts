export { LocalStorageBackend } from './localstorage';
export { SessionStorageBackend } from './sessionstorage';
export { WebStorageBackend } from './webstorage';
export { WebStorageTransaction } from './transaction';
export type {
  IWebStorageTransaction,
  TWebStorageBufferedOp,
  IWebStorageConfig,
  TWebStorageKind,
  TWebStorageOpKind,
  TWebStorageSnapshot,
  TQuotaRecoveryPolicy,
} from './webstorage.types';
export { isWebStorageKind, isQuotaRecoveryPolicy } from './webstorage.schema';
