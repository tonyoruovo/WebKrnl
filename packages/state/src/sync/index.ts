/**
 * @fileoverview
 * @module @webkrnl/state
 * @summary The public API of `@webkrnl/state`.
 * @description
 * Re-exports the Sync subsystem ({@linkcode createSync}), its outbox and its
 * types (docs/ARCHITECTURE.md §19.3).
 *
 * ```text
 *   @webkrnl/state
 *   +-- createSync     the subsystem: id 'sync', featurized, Tab scope, needs Network
 *   +-- Outbox         the changes that wait for the server (Storage: 'sync.outbox.<name>')
 *   +-- mergeOps       how two waiting changes of one entity merge
 *   +-- isPermanent    which push errors stop retries
 *   ```
 *
 * @example
 * Registering Sync
 * ```ts
 * import { createSync } from '@webkrnl/state';
 *
 * const kernel = new Kernel([...centralized, createNetwork(), createStorage(), createSync()], { router: queue.router });
 * ```
 *
 * @example
 * Declaring an entity from another subsystem
 * ```ts
 * import type { ISyncControl } from '@webkrnl/state';
 *
 * const todos = ctx.dependency<ISyncControl>('sync')?.commands.entity<Todo>({ name: 'todos', push });
 * ```
 *
 * @author MathAid
 */

export { Outbox, byOrder, mergeOps } from './outbox';
export { SYNC_COMPLETED, SYNC_FAILED, SYNC_ID } from './sync.const';
export {
  isPermanent,
  isChangeOp,
  isChangeState,
  isConflictStrategy,
  isSyncStatus,
  isRemoteChangeOp,
  isConflictChoice,
  isChange,
  assertChange,
  isRemoteChange,
  assertRemoteChange,
} from './sync.schema';
export { createSync } from './sync';
export type {
  IChange,
  TChangeOp,
  TChangeState,
  TConflictStrategy,
  IEntityDefinition,
  IEntityHandle,
  IOutboxEditor,
  IOutboxStore,
  TPushResult,
  IRemoteChange,
  ISyncControl,
  ISyncData,
  ISyncFailed,
  ISyncNetwork,
  ISyncOptions,
  ISyncReport,
  TSyncStatus,
  ISyncTools,
  TRemoteChangeOp,
  TConflictChoice,
} from './sync.types';
export { SyncNetworkUnavailableError } from './sync.error';
export { createChange, createRemoteChange } from './sync.utils';
