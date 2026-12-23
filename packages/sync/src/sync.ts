/**
 * @fileoverview
 * @summary The Sync subsystem: an outbox of changes that reaches the server exactly once, pulls, and conflicts.
 *
 * @description
 * `createSync` gives the subsystem `sync` (featurized, Tab scope). Network is
 * required. Storage is late-bound (docs/ARCHITECTURE.md §19.3).
 *
 * ```text
 *   todos.update(id, data) --> outbox (merge with a waiting change that was never sent)
 *                          --> pending work in Global State: one entry for each entity type, with the count
 *   run (online, inside the Web Lock 'platform-sync:<name>', one tab at a time)
 *     each waiting change, oldest first:  attempts + 1 (stored) --> push(change, { network })
 *       ok          --> delete from the outbox
 *       conflict    --> server-wins | client-wins | merge | manual
 *       transient   --> keep; later changes of the same entity wait; retry with backoff
 *       permanent   --> state 'failed', 'sync:failed'
 *     pull(cursor) --> apply each change --> keep the cursor
 *   triggers: a change while online, back online, syncNow(), the interval (while visible), start
 *   ```
 *
 * @example
 * Starting Sync
 * ```ts
 * const kernel = new Kernel([createNetwork(), createStorage(), createSync()]);
 * await kernel.start();
 * const todos = kernel.unit<ISyncControl>(SYNC_ID).control!.commands.entity<Todo>({ name: 'todos', push });
 * ```
 *
 * @author MathAid
 */

import {
  computeBackoff,
  defineSubsystem,
  watchSignOut,
  type ISubsystemDefinition,
  type IUnitContext,
  type IView,
  after,
  every,
  withFeatures,
} from '@webkrnl/core';
import { DEPENDENCY_KIND, IMPORTANCE, SCOPE, SUBSYSTEM_KIND } from '@webkrnl/core';
import { NETWORK_ID } from '@webkrnl/network';

import { Outbox, mergeOps } from './outbox/outbox';
import {
  SYNC_ID,
  SYNC_FAILED,
  SYNC_COMPLETED,
  GLOBAL_STATE_ID,
  STORAGE_ID,
  AUTH_ID,
  DEFAULT_RETRY_BASE_MS,
  DEFAULT_RETRY_STRATEGY,
  CHANGE_OP,
  CHANGE_STATE,
} from './sync.const';
import { SyncNetworkUnavailableError } from './sync.error';
import { browserOnline, documentVisible, watchBrowserOnline, withLock, soon } from './sync.io';
import { isPermanent } from './sync.schema';
import type {
  ISyncOptions,
  ISyncData,
  ISyncControl,
  IEntityDefinition,
  ICursorStore,
  ISyncReport,
  IGlobalStateLike,
  ISyncNetwork,
  TChangeOp,
  IChange,
  ISyncFailed,
  IStorageLike,
  ISyncStore,
  IEntityHandle,
} from './sync.types';

/**
 * @summary Makes the Sync subsystem.
 *
 * @example
 * Example 1: An app
 * ```ts
 * new Kernel([createGlobalState(), createNetwork(), createStorage(), createSync({ intervalMs: 60_000 })]);
 * ```
 *
 * @example
 * Example 2: A test
 * ```ts
 * createSync({ intervalMs: false, retry: { baseMs: 1 } });
 * ```
 *
 * @param {ISyncOptions} [options] The interval, the backoff, the name of the outbox, the clock and the ids.
 * @returns {ISubsystemDefinition<ISyncData, ISyncControl>} The definition, for the kernel.
 * @public
 */
export function createSync(
  options: ISyncOptions = {},
): ISubsystemDefinition<ISyncData, ISyncControl, keyof ISyncData, typeof SYNC_ID> {
  // The `now` option wins. Otherwise `init` binds the clock of the kernel (CC-09).
  let now: () => number = options.now ?? Date.now;
  let ids: () => string = options.ids ?? (() => crypto.randomUUID());
  const name = options.name ?? 'default';
  const entities = new Map<string, IEntityDefinition<unknown>>();
  const cursors = new Map<string, string | null>();
  let cursorStore: ICursorStore | null = null;
  let context: IUnitContext<ISyncData> | null = null;
  let online = true;
  let visible = true;
  let paused = false;
  let running: Promise<ISyncReport> | null = null;
  let again: Promise<ISyncReport> | null = null;
  let cancelRetry: (() => void) | undefined;
  let retryRound = 0;
  const retries = options.retry?.retries ?? Infinity;
  const retryBaseMs = options.retry?.baseMs ?? options.retryBaseMs ?? DEFAULT_RETRY_BASE_MS;
  const retryStrategy = options.retry?.strategy ?? DEFAULT_RETRY_STRATEGY;
  let seq = 0;
  const shown = new Map<string, number>();

  /** Shows the outbox as pending work: one entry for each entity type, with the count. */
  const showPending = () => {
    const ctx = context;
    if (!ctx) return;
    const waiting = outbox.list().filter((c) => c.state === CHANGE_STATE.WAITING);
    const counts = new Map<string, number>();
    for (const change of waiting) counts.set(change.entity, (counts.get(change.entity) ?? 0) + 1);
    const globalState = ctx.dependency<IGlobalStateLike>(GLOBAL_STATE_ID);
    for (const entity of new Set([...shown.keys(), ...counts.keys()])) {
      const count = counts.get(entity) ?? 0;
      if (shown.get(entity) === count) continue;
      const id = `sync:${entity}`;
      if (shown.has(entity)) globalState?.commands.endWork(id);
      shown.delete(entity);
      if (count > 0 && globalState) {
        globalState.commands.beginWork({
          id,
          subsystemId: SYNC_ID,
          importance: IMPORTANCE.CRITICAL,
          label: `${count} change${count === 1 ? '' : 's'} to ${entity} waiting`,
        });
        shown.set(entity, count);
      }
    }
    const all = outbox.list();
    ctx.state.update((s) => {
      s.pending = waiting.length;
      s.failed = all.filter((c) => c.state === CHANGE_STATE.FAILED).length;
      s.conflicts = all.filter((c) => c.state === CHANGE_STATE.CONFLICT).length;
      s.persistent = outbox.persistent;
      if (s.failed === 0) s.lastError = null;
      if (s.status !== 'SYNCING')
        s.status = paused ? 'PAUSED' : !online ? 'OFFLINE' : s.failed > 0 ? 'ERROR' : 'IDLE';
    });
  };
  const outbox = new Outbox(showPending);

  /**
   * @throws {SyncNetworkUnavailableError} When a push needs the Network subsystem and it does not run.
   */
  const network = () => {
    const control = context?.dependency<{
      commands: ISyncNetwork['commands'];
      views: Record<string, IView<unknown>>;
    }>(NETWORK_ID);
    if (!control) throw new SyncNetworkUnavailableError();
    return { commands: control.commands } as ISyncNetwork;
  };

  async function record(
    entity: string,
    entityId: string,
    op: TChangeOp,
    data: unknown,
  ): Promise<IChange | null> {
    const result = await outbox.exclusive(async (edit) => {
      const waiting = edit
        .list()
        .filter(
          (c) => c.entity === entity && c.entityId === entityId && c.state === CHANGE_STATE.WAITING,
        );
      const last = waiting.at(-1);
      // Merge only into a change that was never sent: a sent change may be applied already.
      if (last && last.attempts === 0) {
        const merged = mergeOps(last.op, op);
        if (merged === null) {
          await edit.delete(last.id);
          return null;
        }
        const change: IChange = {
          ...last,
          op: merged,
          data: merged === CHANGE_OP.DELETE ? null : data,
        };
        await edit.put(change);
        return change;
      }
      const change: IChange = {
        id: ids(),
        entity,
        entityId,
        op,
        data: op === CHANGE_OP.DELETE ? null : data,
        createdAt: now(),
        seq: seq++,
        attempts: 0,
        state: CHANGE_STATE.WAITING,
        force: false,
        error: null,
      };
      await edit.put(change);
      return change;
    });
    kick();
    return result;
  }

  /** Starts a run soon, when that can do something. */
  function kick() {
    if (!online || paused || !context) return;
    soon(() => void run({ pull: false }).catch((error: unknown) => context?.report(error)));
  }

  function fail(change: IChange, error: unknown) {
    const message = error instanceof Error ? error.message : String(error);
    const ctx = context;
    ctx?.report(error);
    ctx?.state.update(
      (s) => void (s.lastError = `[sync] ${change.entity}/${change.entityId}: ${message}`),
    );
    const payload: ISyncFailed = {
      changeId: change.id,
      entity: change.entity,
      entityId: change.entityId,
      error: message,
    };
    ctx?.port
      .send({ eventId: SYNC_FAILED, payload, importance: IMPORTANCE.HIGH })
      .catch((e: unknown) => ctx.report(e));
    return outbox.put({ ...change, state: CHANGE_STATE.FAILED, error: message });
  }

  async function pushAll(): Promise<{ pushed: number; failed: number; transient: boolean }> {
    let pushed = 0;
    let failed = 0;
    let transient = false;
    const blocked = new Set<string>();
    for (const listed of outbox.list()) {
      if (!online || paused) {
        transient = true;
        break;
      }
      const current = outbox.get(listed.id);
      if (!current || current.state !== CHANGE_STATE.WAITING) continue;
      const definition = entities.get(current.entity);
      const key = `${current.entity}/${current.entityId}`;
      if (!definition || blocked.has(key)) continue;
      // Store the attempt first: from now on, this change never merges with a new one.
      let change: IChange = { ...current, attempts: current.attempts + 1 };
      await outbox.put(change);
      for (let round = 0; ; round++) {
        try {
          const result = await definition.push(change, { network: network() });
          if (!result || !('conflict' in result)) {
            await outbox.delete(change.id);
            pushed++;
            break;
          }
          const remote = result.conflict;
          const strategy = round > 0 ? 'manual' : (definition.conflict ?? 'server-wins');
          if (strategy === 'server-wins') {
            await definition.apply?.({ entityId: change.entityId, op: 'upsert', data: remote });
            await outbox.delete(change.id);
            break;
          }
          if (strategy === 'manual' || (strategy === 'merge' && !definition.merge)) {
            await outbox.put({ ...change, state: CHANGE_STATE.CONFLICT, remote });
            break;
          }
          const data =
            strategy === 'merge' ? definition.merge!(change.data as never, remote) : change.data;
          change = { ...change, data, force: true, attempts: change.attempts + 1 };
          await outbox.put(change);
        } catch (error) {
          if (isPermanent(error)) {
            await fail(change, error);
            failed++;
          } else {
            transient = true;
            blocked.add(key);
            const message = error instanceof Error ? error.message : String(error);
            await outbox.put({ ...change, error: message });
          }
          break;
        }
      }
    }
    return { pushed, failed, transient };
  }

  async function pullAll(): Promise<number> {
    let pulled = 0;
    for (const definition of entities.values()) {
      if (!definition.pull || !online) continue;
      const key = `cursor:${definition.name}`;
      const stored = cursors.has(key)
        ? cursors.get(key)!
        : ((await cursorStore?.get(key).catch(() => undefined))?.cursor ?? null);
      const result = await definition.pull(stored, { network: network() });
      for (const change of result.changes) {
        // A local change that waits wins over the server's: the push sends it next.
        const local = outbox
          .list()
          .some(
            (c) =>
              c.entity === definition.name &&
              c.entityId === change.entityId &&
              c.state !== CHANGE_STATE.FAILED,
          );
        if (local) continue;
        await definition.apply?.(change);
        pulled++;
      }
      cursors.set(key, result.cursor);
      await cursorStore?.set(key, { cursor: result.cursor }).catch(() => undefined);
    }
    return pulled;
  }

  function run(runOptions: { pull?: boolean } = {}): Promise<ISyncReport> {
    const report = (pushed = 0, pulled = 0, failed = 0): ISyncReport => {
      const all = outbox.list();
      return {
        pushed,
        pulled,
        failed,
        conflicts: all.filter((c) => c.state === CHANGE_STATE.CONFLICT).length,
        waiting: all.filter((c) => c.state === CHANGE_STATE.WAITING).length,
      };
    };
    if (!online || paused || !context) return Promise.resolve(report());
    if (running) {
      // One run at a time in this tab; the calls during a run share one run after it.
      again ??= running.then(() => {
        again = null;
        return run(runOptions);
      });
      return again;
    }
    running = (async () => {
      const ctx = context!;
      ctx.state.update((s) => void (s.status = 'SYNCING'));
      const work = async () => {
        await outbox.reload();
        const result = await pushAll();
        const pulled =
          runOptions.pull === false
            ? 0
            : await pullAll().catch((error: unknown) => {
                ctx.report(error);
                return 0;
              });
        return { ...result, pulled };
      };
      try {
        const result = await withLock(`platform-sync:${name}`, work);
        cancelRetry?.();
        if (result.transient && online && !paused && retryRound < retries) {
          // Retry with backoff; the round count grows until a run sends everything.
          cancelRetry = after(
            computeBackoff({
              base: retryBaseMs,
              attempts: retryRound++,
              strategy: retryStrategy,
            }),
            () => void run({ pull: false }).catch((error: unknown) => ctx.report(error)),
            { unref: true },
          );
        } else if (!result.transient) {
          retryRound = 0;
        }
        const done = report(result.pushed, result.pulled, result.failed);
        ctx.state.update((s) => {
          s.lastSyncAt = now();
        });
        if (done.pushed + done.pulled + done.failed > 0) {
          ctx.port
            .send({ eventId: SYNC_COMPLETED, payload: done })
            .catch((error: unknown) => ctx.report(error));
        }
        return done;
      } finally {
        ctx.state.update((s) => void (s.status = 'IDLE'));
        showPending();
      }
    })().finally(() => {
      running = null;
    });
    return running;
  }

  const readable = { readable: true } as const;
  return withFeatures(
    defineSubsystem({
      id: SYNC_ID,
      scope: SCOPE.TAB,
      kind: SUBSYSTEM_KIND.FEATURIZED,
      requires: [
        { target: NETWORK_ID, kind: DEPENDENCY_KIND.REQUIRED },
        { target: GLOBAL_STATE_ID, kind: DEPENDENCY_KIND.OPTIONAL },
        { target: STORAGE_ID, kind: DEPENDENCY_KIND.OPTIONAL },
        { target: AUTH_ID, kind: DEPENDENCY_KIND.OPTIONAL },
      ],
      state: {
        initial: {
          status: 'IDLE',
          pending: 0,
          failed: 0,
          conflicts: 0,
          lastSyncAt: null,
          lastError: null,
          persistent: false,
        } as ISyncData,
        policy: {
          status: readable,
          pending: readable,
          failed: readable,
          conflicts: readable,
          lastSyncAt: readable,
          lastError: readable,
          persistent: readable,
        },
      },

      init(ctx) {
        now = options.now ?? (() => ctx.now());
        ids = options.ids ?? (() => ctx.ids());
        context = ctx;
        const setEnvironment = (next: { online: boolean; visible: boolean }) => {
          const cameOnline = next.online && !online;
          online = next.online;
          visible = next.visible;
          showPending();
          if (cameOnline) void run().catch((error: unknown) => ctx.report(error));
        };
        let fromGlobal = false;
        let stopView: (() => void) | undefined;
        const stopGlobal = ctx.watch<IGlobalStateLike>(GLOBAL_STATE_ID, (globalState) => {
          stopView?.();
          stopView = undefined;
          shown.clear();
          fromGlobal = globalState !== undefined;
          const browser = () => ({ online: browserOnline(), visible: documentVisible() });
          if (!globalState) return setEnvironment(browser());
          const read = () => {
            const s = globalState.views.state.getSnapshot();
            setEnvironment({ online: s.online ?? true, visible: s.visible ?? true });
          };
          stopView = globalState.views.state.subscribe(read);
          read();
        });
        const onBrowser = () => {
          if (!fromGlobal) setEnvironment({ online: browserOnline(), visible });
        };
        const stopBrowser = watchBrowserOnline(onBrowser);

        let stopRemote: (() => void) | undefined;
        const stopStorage = ctx.watch<IStorageLike>(STORAGE_ID, (storage) => {
          stopRemote?.();
          stopRemote = undefined;
          if (!storage) {
            cursorStore = null;
            void outbox.bind(null).then(showPending);
            return;
          }
          const collection = storage.commands.collection({
            name: `sync.outbox.${name}`,
          }) as ISyncStore;
          cursorStore = storage.commands.collection({
            name: `sync.cursors.${name}`,
          }) as ICursorStore;
          // Another tab changed the outbox: read it again.
          stopRemote = collection.subscribe((change) => {
            if (change.remote) void outbox.reload().catch((error: unknown) => ctx.report(error));
          });
          void outbox
            .bind(collection)
            .then(() => kick())
            .catch((error: unknown) => ctx.report(error));
        });

        const interval = options.intervalMs ?? 300_000;
        const stopTimer =
          interval === false
            ? undefined
            : every(
                interval,
                () => {
                  if (visible) void run().catch((error: unknown) => ctx.report(error));
                },
                { unref: true },
              );
        kick();

        // Sign-out (ARCHITECTURE §5.1): the changes of a user never reach the next user.
        const stopSignOut = watchSignOut(ctx, async () => {
          cancelRetry?.();
          await outbox.clear();
          cursors.clear();
          await cursorStore?.clear();
          ctx.state.update((s) => void (s.lastError = null));
          showPending();
        });

        return async () => {
          stopSignOut();
          // Stop new runs, then let the current run end before Storage and Network stop.
          paused = true;
          cancelRetry?.();
          await (again ?? running)?.catch(() => undefined);
          stopGlobal();
          stopView?.();
          stopStorage();
          stopRemote?.();
          stopTimer?.();
          cancelRetry?.();
          stopBrowser();
          const globalState = ctx.dependency<IGlobalStateLike>(GLOBAL_STATE_ID);
          for (const entity of shown.keys()) globalState?.commands.endWork(`sync:${entity}`);
          shown.clear();
          context = null;
          paused = false;
        };
      },

      control: (ctx) => ({
        commands: {
          entity<T>(definition: IEntityDefinition<T>): IEntityHandle<T> {
            entities.set(definition.name, definition as IEntityDefinition<unknown>);
            kick();
            return {
              name: definition.name,
              create: (entityId, data) =>
                record(
                  definition.name,
                  entityId,
                  CHANGE_OP.CREATE,
                  data,
                ) as Promise<IChange<T> | null>,
              update: (entityId, data) =>
                record(
                  definition.name,
                  entityId,
                  CHANGE_OP.UPDATE,
                  data,
                ) as Promise<IChange<T> | null>,
              remove: (entityId) =>
                record(
                  definition.name,
                  entityId,
                  CHANGE_OP.DELETE,
                  null,
                ) as Promise<IChange<T> | null>,
              pending: () =>
                outbox.list().filter((c) => c.entity === definition.name) as IChange<T>[],
            };
          },
          syncNow: (runOptions?: { readonly pull?: boolean }) => run(runOptions),
          pause() {
            paused = true;
            cancelRetry?.();
            showPending();
          },
          resume() {
            paused = false;
            showPending();
            void run().catch((error: unknown) => ctx.report(error));
          },
          async resolve(changeId, choice) {
            const change = outbox.get(changeId);
            if (!change || change.state !== CHANGE_STATE.CONFLICT) return false;
            if (choice === 'remote') {
              await entities
                .get(change.entity)
                ?.apply?.({ entityId: change.entityId, op: 'upsert', data: change.remote });
              await outbox.delete(change.id);
              return true;
            }
            const data = choice === 'local' ? change.data : choice.data;
            await outbox.put({
              ...change,
              data,
              state: CHANGE_STATE.WAITING,
              force: true,
              error: null,
            });
            kick();
            return true;
          },
          async retryFailed() {
            const failed = outbox.list().filter((c) => c.state === CHANGE_STATE.FAILED);
            for (const change of failed)
              await outbox.put({ ...change, state: CHANGE_STATE.WAITING, error: null });
            ctx.state.update((s) => void (s.lastError = null));
            kick();
            return failed.length;
          },
          discard: (changeId: string) => outbox.delete(changeId),
          outbox: () => outbox.list(),
        },
        views: { state: ctx.state.readable },
      }),
    }),
    options.features,
  );
}
