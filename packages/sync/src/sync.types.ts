/**
 * @fileoverview
 * @summary The types of `@webkrnl/sync`.
 * @author MathAid
 */

import type {
  IControlInterface,
  IRetryOptions,
  IUnitDefinition,
  IView,
  TImportance,
} from '@webkrnl/core';

import type {
  CHANGE_OPS,
  CHANGE_STATES,
  CONFLICT_STRATEGIES,
  SYNC_STATUSES,
  REMOTE_CHANGE_OPS,
  CONFLICT_CHOICES,
} from './sync.const';

/**
 * @summary The part of a Storage collection that the outbox uses.
 * @description Sync does not import `@webkrnl/storage`. Any object with this shape works.
 * @public
 */
export interface IOutboxStore {
  /**
   * @summary Returns every change.
   * @example
   * Reading
   * ```ts
   * await store.entries();
   * ```
   * @returns {Promise<Array<{ key: string; value: IChange }>>} The changes.
   */
  entries(): Promise<Array<{ key: string; value: IChange }>>;
  /**
   * @summary Writes a change.
   * @example
   * Writing
   * ```ts
   * await store.set(change.id, change);
   * ```
   * @param {string} key The id of the change.
   * @param {IChange} value The change.
   * @returns {Promise<void>} Resolves when the change is stored.
   */
  set(key: string, value: IChange): Promise<void>;
  /**
   * @summary Deletes a change.
   * @example
   * Deleting
   * ```ts
   * await store.delete(change.id);
   * ```
   * @param {string} key The id of the change.
   * @returns {Promise<void>} Resolves when the change is deleted.
   */
  delete(key: string): Promise<void>;
}

/**
 * @summary The operations that an exclusive section of the outbox can do.
 * @public
 */
export interface IOutboxEditor {
  /**
   * @summary Returns every change, oldest first.
   * @example
   * Reading
   * ```ts
   * edit.list();
   * ```
   * @returns {IChange[]} The changes.
   */
  list(): IChange[];
  /**
   * @summary Adds or replaces a change.
   * @example
   * Writing
   * ```ts
   * await edit.put(change);
   * ```
   * @param {IChange} change The change.
   * @returns {Promise<void>} Resolves when the change is stored.
   */
  put(change: IChange): Promise<void>;
  /**
   * @summary Deletes a change.
   * @example
   * Deleting
   * ```ts
   * await edit.delete(id);
   * ```
   * @param {string} id The id of the change.
   * @returns {Promise<boolean>} `true` when the change existed.
   */
  delete(id: string): Promise<boolean>;
}

/**
 * @summary The part of Global State that Sync uses. It does not import the package.
 * @internal
 */
export interface IGlobalStateLike extends IControlInterface {
  readonly commands: {
    beginWork(work: {
      id: string;
      subsystemId: string;
      importance: TImportance;
      label?: string;
    }): boolean;
    endWork(id: string): void;
  };
  readonly views: {
    readonly state: IView<{ readonly online?: boolean; readonly visible?: boolean }>;
  };
}

/**
 * @summary The part of a Storage collection that Sync uses.
 * @internal
 */
export interface ISyncStore extends IOutboxStore {
  subscribe(listener: (change: { remote: boolean }) => void): () => void;
}

/**
 * @summary The part of a Storage collection that keeps the pull cursors.
 * @internal
 */
export interface ICursorStore {
  get(key: string): Promise<{ cursor: string | null } | undefined>;
  set(key: string, value: { cursor: string | null }): Promise<void>;
  clear(): Promise<void>;
}

/**
 * @summary The part of Storage that Sync uses.
 * @internal
 */
export interface IStorageLike extends IControlInterface {
  readonly commands: {
    collection(definition: { name: string }): unknown;
  };
}

/**
 * @summary The kinds of change.
 * @public
 */
export type TChangeOp = (typeof CHANGE_OPS)[number];

/**
 * @summary Where a change is: waiting to be sent, failed for good, or in a conflict that waits for a choice.
 * @public
 */
export type TChangeState = (typeof CHANGE_STATES)[number];

/**
 * @summary One change in the outbox.
 *
 * @example
 * Example 1: A waiting update
 * ```ts
 * // { id: '6f1…', entity: 'todos', entityId: 't1', op: 'update', data: { title: 'Tea' }, state: 'waiting', attempts: 0, ... }
 * ```
 *
 * @example
 * Example 2: A conflict
 * ```ts
 * // { state: 'conflict', remote: { title: 'Coffee' }, ... }
 * ```
 *
 * @template T The type of the entity data.
 * @public
 */
export interface IChange<T = unknown> {
  /**
   * @summary The id of the change. Send it as the `Idempotency-Key`, so the server applies it once.
   */
  readonly id: string;
  /**
   * @summary The entity type, for example `todos`.
   */
  readonly entity: string;
  /**
   * @summary The id of the entity.
   */
  readonly entityId: string;
  /**
   * @summary The kind of change.
   */
  readonly op: TChangeOp;
  /**
   * @summary The data, or `null` for a delete.
   */
  readonly data: T | null;
  /**
   * @summary When the change was made, in Unix milliseconds.
   */
  readonly createdAt: number;
  /**
   * @summary The order of changes made in the same millisecond.
   */
  readonly seq: number;
  /**
   * @summary The number of times the change was sent.
   */
  readonly attempts: number;
  /**
   * @summary Where the change is.
   */
  readonly state: TChangeState;
  /**
   * @summary Asks the server to overwrite its version (after a conflict).
   */
  readonly force: boolean;
  /**
   * @summary The message of the last error, or `null`.
   */
  readonly error: string | null;
  /**
   * @summary The version of the server, for a conflict.
   */
  readonly remote?: T;
}

/**
 * @summary The operation of a change from the server.
 * @public
 */
export type TRemoteChangeOp = (typeof REMOTE_CHANGE_OPS)[number];

/**
 * @summary A change from the server, from a pull.
 * @example
 * Example 1: An upsert
 * ```ts
 * // { entityId: 't2', op: 'upsert', data: { title: 'From the phone' } }
 * ```
 * @example
 * Example 2: A delete
 * ```ts
 * // { entityId: 't3', op: 'delete' }
 * ```
 * @template T The type of the entity data.
 * @public
 */
export interface IRemoteChange<T = unknown> {
  /**
   * @summary The id of the entity.
   */
  readonly entityId: string;
  /**
   * @summary `upsert` or `delete`.
   */
  readonly op: TRemoteChangeOp;
  /**
   * @summary The data, for an upsert.
   */
  readonly data?: T;
}

/**
 * @summary What a push handler returns: nothing for a success, or the server's version for a conflict.
 * @public
 */
export type TPushResult<T> = void | {
  /**
   * @summary The version of the server.
   */
  readonly conflict: T;
};

/**
 * @summary How Sync solves a conflict.
 * @description
 * - `server-wins`: drop the change and apply the server's version. The default.
 * - `client-wins`: send the change again with `force`.
 * - `merge`: send `merge(local, remote)` with `force`.
 * - `manual`: keep the change in `conflicts` until `resolve`.
 * @public
 */
export type TConflictStrategy = (typeof CONFLICT_STRATEGIES)[number];

/**
 * @summary The part of the Network control that Sync gives to handlers.
 * @description Sync does not import `@webkrnl/network`. Errors with a
 * `status` of 4xx (except 408, 425 and 429) are permanent; other errors are transient.
 * @public
 */
export interface ISyncNetwork {
  /**
   * @summary The commands of the Network.
   */
  readonly commands: {
    /**
     * @summary Sends a request through the Network.
     * @example
     * Pushing a change
     * ```ts
     * await network.commands.request({ url: '/todos/t1', method: 'PUT', body: change.data, idempotencyKey: change.id });
     * ```
     * @param config The request.
     * @returns The response of the Network.
     */
    request<R = unknown>(config: {
      url: string;
      method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
      body?: unknown;
      query?: Record<string, string | number | boolean | undefined>;
      headers?: Record<string, string>;
      idempotencyKey?: string;
      allowErrorStatus?: boolean;
      background?: boolean;
    }): Promise<{ readonly status: number; readonly data: R }>;
  };
}

/**
 * @summary What a handler gets.
 * @public
 */
export interface ISyncTools {
  /**
   * @summary The Network.
   */
  readonly network: ISyncNetwork;
}

/**
 * @summary The definition of an entity type.
 *
 * @example
 * Example 1: Push only
 * ```ts
 * sync.commands.entity<Note>({ name: 'notes', push: pushNote });
 * ```
 *
 * @example
 * Example 2: Push, pull and a merge
 * ```ts
 * sync.commands.entity<Todo>({ name: 'todos', push, pull, apply: writeLocal, merge: (l, r) => ({ ...r, ...l }), conflict: 'merge' });
 * ```
 *
 * @template T The type of the entity data.
 * @public
 */
export interface IEntityDefinition<T> {
  /**
   * @summary The name of the entity type.
   */
  readonly name: string;
  /**
   * @summary Sends one change to the server.
   * @example
   * A REST push
   * ```ts
   * push: async (change, { network }) => {
   *   const response = await network.commands.request({ url: `/todos/${change.entityId}`, method: 'PUT', body: change.data, idempotencyKey: change.id, allowErrorStatus: true });
   *   if (response.status === 409) return { conflict: response.data as Todo };
   * }
   * ```
   * @param {IChange<T>} change The change.
   * @param {ISyncTools} tools The Network.
   * @returns {Promise<TPushResult<T>>} Nothing, or the server's version for a conflict.
   * @throws {Error} When the push fails. A `status` of 4xx (not 408, 425, 429) makes the failure permanent.
   */
  push(change: IChange<T>, tools: ISyncTools): Promise<TPushResult<T>>;
  /**
   * @summary Gets the changes from the server since a cursor.
   * @example
   * A pull
   * ```ts
   * pull: async (cursor, { network }) => (await network.commands.request({ url: '/todos/changes', query: { since: cursor ?? '' } })).data
   * ```
   * @param {string | null} cursor The cursor of the last pull, or `null`.
   * @param {ISyncTools} tools The Network.
   * @returns The changes and the new cursor.
   */
  pull?(
    cursor: string | null,
    tools: ISyncTools,
  ): Promise<{ readonly changes: readonly IRemoteChange<T>[]; readonly cursor: string | null }>;
  /**
   * @summary Writes a change from the server into the local data of the app.
   * @example
   * Writing to a Storage collection
   * ```ts
   * apply: (change) => (change.op === 'delete' ? todos.delete(change.entityId) : todos.set(change.entityId, change.data!))
   * ```
   * @param {IRemoteChange<T>} change The change from the server.
   * @returns {void | Promise<void>} Resolves when the change is written.
   */
  apply?(change: IRemoteChange<T>): void | Promise<void>;
  /**
   * @summary Merges the local and the server's version, for the `merge` strategy.
   * @example
   * The local fields win
   * ```ts
   * merge: (local, remote) => ({ ...remote, ...local })
   * ```
   * @param {T} local The local version.
   * @param {T} remote The server's version.
   * @returns {T} The merged version.
   */
  merge?(local: T, remote: T): T;
  /**
   * @summary The conflict strategy. The default is `server-wins`.
   */
  readonly conflict?: TConflictStrategy;
}

/**
 * @summary The handle of an entity type, from `commands.entity`.
 * @example
 * Example 1: Making changes
 * ```ts
 * await todos.create('t1', { title: 'Tea' });
 * await todos.update('t1', { title: 'Green tea' });
 * await todos.remove('t1');
 * ```
 * @example
 * Example 2: Showing what waits
 * ```ts
 * badge.textContent = String(todos.pending().length);
 * ```
 * @template T The type of the entity data.
 * @public
 */
export interface IEntityHandle<T> {
  /**
   * @summary The name of the entity type.
   */
  readonly name: string;
  /**
   * @summary Records a new entity.
   * @example
   * Creating
   * ```ts
   * await todos.create('t1', { title: 'Tea' });
   * ```
   * @param {string} entityId The id of the entity.
   * @param {T} data The data.
   * @returns {Promise<IChange<T> | null>} The change in the outbox, or `null` when it cancelled a waiting change.
   */
  create(entityId: string, data: T): Promise<IChange<T> | null>;
  /**
   * @summary Records new data for an entity.
   * @example
   * Updating
   * ```ts
   * await todos.update('t1', { title: 'Green tea' });
   * ```
   * @param {string} entityId The id of the entity.
   * @param {T} data The data.
   * @returns {Promise<IChange<T> | null>} The change in the outbox.
   */
  update(entityId: string, data: T): Promise<IChange<T> | null>;
  /**
   * @summary Records that an entity is deleted.
   * @example
   * Deleting
   * ```ts
   * await todos.remove('t1');
   * ```
   * @param {string} entityId The id of the entity.
   * @returns {Promise<IChange<T> | null>} The change in the outbox, or `null` when it cancelled a waiting create.
   */
  remove(entityId: string): Promise<IChange<T> | null>;
  /**
   * @summary Returns the changes of this entity type in the outbox, oldest first.
   * @example
   * Listing
   * ```ts
   * todos.pending().length;
   * ```
   * @returns {IChange<T>[]} The changes.
   */
  pending(): IChange<T>[];
}

/**
 * @summary The status of Sync.
 * @public
 */
export type TSyncStatus = (typeof SYNC_STATUSES)[number];

/**
 * @summary The result of one sync run.
 * @example
 * Example 1: Everything sent
 * ```ts
 * // { pushed: 3, pulled: 2, failed: 0, conflicts: 0, waiting: 0 }
 * ```
 * @example
 * Example 2: Offline
 * ```ts
 * // { pushed: 0, pulled: 0, failed: 0, conflicts: 0, waiting: 3 }
 * ```
 * @public
 */
export interface ISyncReport {
  /**
   * @summary The changes that the server confirmed.
   */
  readonly pushed: number;
  /**
   * @summary The changes from the server that were applied.
   */
  readonly pulled: number;
  /**
   * @summary The changes that failed for good in this run.
   */
  readonly failed: number;
  /**
   * @summary The conflicts that wait for a choice.
   */
  readonly conflicts: number;
  /**
   * @summary The changes that still wait.
   */
  readonly waiting: number;
}

/**
 * @summary The state of Sync.
 * @example
 * Example 1: Offline with work
 * ```ts
 * // { status: 'OFFLINE', pending: 4, failed: 0, conflicts: 0, lastSyncAt: 1700000000000, lastError: null, persistent: true }
 * ```
 * @example
 * Example 2: A failure
 * ```ts
 * // { status: 'ERROR', failed: 1, lastError: '[sync] todos/t9: 422 Unprocessable', ... }
 * ```
 * @public
 */
export interface ISyncData {
  /**
   * @summary The status.
   */
  status: TSyncStatus;
  /**
   * @summary The changes that wait to be sent.
   */
  pending: number;
  /**
   * @summary The changes that failed for good.
   */
  failed: number;
  /**
   * @summary The conflicts that wait for a choice.
   */
  conflicts: number;
  /**
   * @summary When the last run ended, in Unix milliseconds, or `null`.
   */
  lastSyncAt: number | null;
  /**
   * @summary The message of the last error, or `null`.
   */
  lastError: string | null;
  /**
   * @summary Tells if the outbox is kept in Storage, so it survives a reload.
   */
  persistent: boolean;
}

/**
 * @summary The payload of the broadcast `sync:failed`.
 * @public
 */
export interface ISyncFailed {
  /**
   * @summary The id of the change.
   */
  readonly changeId: string;
  /**
   * @summary The entity type.
   */
  readonly entity: string;
  /**
   * @summary The id of the entity.
   */
  readonly entityId: string;
  /**
   * @summary The message of the error.
   */
  readonly error: string;
}

/**
 * @summary Options of {@linkcode createSync}.
 * @example
 * Example 1: An app
 * ```ts
 * createSync({ intervalMs: 60_000 });
 * ```
 * @example
 * Example 2: Tests: no timer, fast retries
 * ```ts
 * createSync({ intervalMs: false, retryBaseMs: 1 });
 * ```
 * @public
 */
export interface ISyncOptions {
  /**
   * @summary The time between automatic runs, in milliseconds, or `false`. The default is 300 000.
   */
  readonly intervalMs?: number | false;
  /**
   * @summary The automatic runs after a transient failure (CC-09).
   * @description The defaults are no limit (`Infinity`), a first wait of
   * 1 000 milliseconds and the `exponential-jitter` strategy. After the last
   * retry, the next run starts at the interval, or when the app calls `run()`.
   */
  readonly retry?: IRetryOptions;
  /**
   * @summary The base wait of the backoff after a transient failure, in milliseconds. The default is 1 000.
   * @deprecated Use `retry: { baseMs }` (CC-09). When both are set, `retry.baseMs` wins. A later release removes it.
   */
  readonly retryBaseMs?: number;
  /**
   * @summary The name of the outbox in Storage and of the Web Lock. The default is `default`.
   */
  readonly name?: string;
  /**
   * @summary The clock, in Unix milliseconds. The default is the clock of the kernel (`ctx.now()`).
   * @deprecated Give `now` to the kernel (`IKernelOptions.now`). The unit reads it with `ctx.now()`. This option still wins when it is set. A later release removes it (CC-09).
   */
  readonly now?: () => number;
  /**
   * @summary Makes change ids. The default is the id source of the kernel (`ctx.ids()`).
   * @deprecated Give `ids` to the kernel (`IKernelOptions.ids`). The unit reads it with `ctx.ids()`. This option still wins when it is set. A later release removes it (CC-09).
   */
  readonly ids?: () => string;
  /**
   * @summary Extra features of the subsystem (ARCHITECTURE §24.5).
   * @description A feature brings its own state, processors and features. It
   * cannot replace a built-in feature (`FeatureConflictError`). To switch a
   * built-in feature off, use the kernel option `disabled`.
   */
  readonly features?: readonly IUnitDefinition[];
}

/**
 * @summary Which side wins a conflict.
 * @public
 */
export type TConflictChoice = (typeof CONFLICT_CHOICES)[number];

/**
 * @summary The control interface of Sync.
 * @public
 */
export interface ISyncControl {
  /**
   * @summary The commands.
   */
  readonly commands: {
    /**
     * @summary Declares an entity type and returns its handle.
     * @example
     * Todos
     * ```ts
     * const todos = commands.entity<Todo>({ name: 'todos', push });
     * ```
     * @param {IEntityDefinition<T>} definition The definition.
     * @returns {IEntityHandle<T>} The handle.
     */
    entity<T>(definition: IEntityDefinition<T>): IEntityHandle<T>;
    /**
     * @summary Sends the outbox and pulls now.
     * @example
     * A pull-to-refresh
     * ```ts
     * const report = await commands.syncNow();
     * ```
     * @param {object} [options] `pull: false` only sends.
     * @returns {Promise<ISyncReport>} What the run did.
     */
    syncNow(options?: { readonly pull?: boolean }): Promise<ISyncReport>;
    /**
     * @summary Stops automatic runs until `resume`.
     * @example
     * During a large import
     * ```ts
     * commands.pause();
     * ```
     * @returns {void}
     */
    pause(): void;
    /**
     * @summary Starts automatic runs again, and runs now.
     * @example
     * After the import
     * ```ts
     * commands.resume();
     * ```
     * @returns {void}
     */
    resume(): void;
    /**
     * @summary Solves a conflict: keep the local version, take the server's, or send other data.
     * @example
     * Keeping the local version
     * ```ts
     * await commands.resolve(change.id, 'local');
     * ```
     * @param {string} changeId The id of the change.
     * @param choice `local`, `remote`, or `{ data }` to send other data.
     * @returns {Promise<boolean>} `true` when the change was a conflict.
     */
    resolve(
      changeId: string,
      choice: TConflictChoice | { readonly data: unknown },
    ): Promise<boolean>;
    /**
     * @summary Puts the failed changes back in the outbox.
     * @example
     * After a fix on the server
     * ```ts
     * await commands.retryFailed();
     * ```
     * @returns {Promise<number>} The number of changes put back.
     */
    retryFailed(): Promise<number>;
    /**
     * @summary Deletes a change from the outbox, without sending it.
     * @example
     * Giving up a failed change
     * ```ts
     * await commands.discard(change.id);
     * ```
     * @param {string} changeId The id of the change.
     * @returns {Promise<boolean>} `true` when the change existed.
     */
    discard(changeId: string): Promise<boolean>;
    /**
     * @summary Returns every change in the outbox, oldest first.
     * @example
     * A debug panel
     * ```ts
     * commands.outbox().filter((c) => c.state === 'failed');
     * ```
     * @returns {IChange[]} The changes.
     */
    outbox(): IChange[];
  };
  /**
   * @summary The views.
   */
  readonly views: {
    /**
     * @summary The state of Sync.
     */
    readonly state: IView<ISyncData>;
  };
}
