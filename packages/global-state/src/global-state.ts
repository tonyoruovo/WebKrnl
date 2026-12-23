/**
 * @fileoverview
 * @summary The Global State subsystem: derived platform status, admission, pending work, environment and tab identity.
 * @description
 * Implements Global State as described in docs/ARCHITECTURE.md §10.1 and the
 * amended `old-docs/proposals/global_PROPOSAL.md`. It is a centralized, tab-scoped
 * subsystem with the id `global-state`.
 *
 * ```text
 *   ctx.statuses ----+
 *   pending work ----+--> derivePlatformStatus --> state.status --> canAccept()
 *   environment -----+                                               (the Queue's admission)
 *   environment + setReachable (the probe) -------> state.online, state.reachable
 *   tab identity ---------------------------------> state.tabId
 *   ```
 *
 * Other units read it through `ctx.dependency('global-state')`; applications
 * through `kernel.unit('global-state').control`.
 *
 * @example
 * Registering it with the kernel
 * ```ts
 * import { Kernel } from '@webkrnl/core';
 * import { createGlobalState } from '@webkrnl/global-state';
 *
 * const kernel = new Kernel([createGlobalState(), ...otherSubsystems]);
 * await kernel.start();
 * ```
 *
 * @example
 * Showing the platform status and pending work
 * ```ts
 * const state = kernel.unit<IGlobalStateControl>('global-state').control!.views.state;
 * state.subscribe(() => {
 *   const { status, pending, online } = state.getSnapshot();
 *   statusBar.textContent = `${status}, ${pending?.length ?? 0} pending${online ? '' : ', offline'}`;
 * });
 * ```
 *
 * @author MathAid
 */

import { defineSubsystem, type ISubsystemDefinition, type TImportance } from '@webkrnl/core';
import { SCOPE, SUBSYSTEM_KIND, withFeatures } from '@webkrnl/core';

import { GLOBAL_STATE_ID } from './global-state.const';
import { createBrowserEnvironment } from './global-state.io';
import { canAccept } from './global-state.schema';
import type {
  IGlobalStateOptions,
  IGlobalStateData,
  IGlobalStateControl,
} from './global-state.types';
import { summarizeUnits, derivePlatformStatus } from './status/status';
import { createTabCounter } from './tab-count/tab-count';
import { resolveTabIdentity } from './tab-identity/tab-identity';

/**
 * @summary Creates the Global State subsystem.
 *
 * @description
 * Returns a centralized, tab-scoped {@linkcode ISubsystemDefinition} with the
 * id {@linkcode GLOBAL_STATE_ID}. On start it resolves the tab identity, then
 * re-derives the platform status whenever any unit's lifecycle, the pending
 * work, or the environment changes. On shutdown its status becomes `STOPPED`.
 *
 * @example
 * Example 1: With defaults
 * ```ts
 * const kernel = new Kernel([createGlobalState(), ...subsystems]);
 * ```
 *
 * @example
 * Example 2: Reading the status from another unit
 * ```ts
 * requires: [{ target: 'global-state', kind: 'optional' }],
 * init: (ctx) => {
 *   const status = ctx.dependency<IGlobalStateControl>('global-state')?.views.state.getSnapshot().status;
 * },
 * ```
 *
 * @example
 * Example 3: With the reachability probe
 * ```ts
 * createGlobalState({ features: [createReachabilityProbe({ url: 'https://api.example.com/health' })] });
 * ```
 *
 * @param {IGlobalStateOptions} [options] Busy threshold, environment, tab identity, clock and features.
 * @returns {ISubsystemDefinition<IGlobalStateData, IGlobalStateControl>} The subsystem.
 *
 * @public
 */
export function createGlobalState(
  options: IGlobalStateOptions = {},
): ISubsystemDefinition<
  IGlobalStateData,
  IGlobalStateControl,
  keyof IGlobalStateData,
  typeof GLOBAL_STATE_ID
> {
  const busyThreshold = options.busyThreshold ?? 50;
  // The `now` option wins. Otherwise `init` binds the clock of the kernel (CC-09).
  let now: () => number = options.now ?? Date.now;
  const environment = options.environment ?? createBrowserEnvironment();
  const readable = { readable: true } as const;

  return withFeatures(
    defineSubsystem({
      id: GLOBAL_STATE_ID,
      scope: SCOPE.TAB,
      kind: SUBSYSTEM_KIND.CENTRALIZED,
      state: {
        initial: {
          status: 'INITIALIZING',
          tabId: '',
          online: environment.online(),
          reachable: null,
          visible: environment.visible(),
          pending: [],
          units: summarizeUnits({}),
          tabs: 1,
        } as IGlobalStateData,
        policy: {
          status: readable,
          tabId: readable,
          online: readable,
          reachable: readable,
          visible: readable,
          pending: readable,
          units: readable,
          tabs: readable,
        },
      },
      async init(ctx) {
        now = options.now ?? (() => ctx.now());
        const identity =
          options.tabIdentity === false
            ? { id: 'tab', close: () => {} }
            : await resolveTabIdentity(options.tabIdentity);

        const recompute = () =>
          ctx.state.update((s) => {
            s.tabId = identity.id;
            s.online = environment.online() && s.reachable !== false;
            s.visible = environment.visible();
            s.units = summarizeUnits(ctx.statuses.getSnapshot(), ctx.id);
            s.status = derivePlatformStatus(s.units, s.pending.length, busyThreshold);
          });

        recompute();
        const stopStatuses = ctx.statuses.subscribe(recompute);
        const stopEnvironment = environment.subscribe(recompute);
        const counter =
          options.tabCount === false ? null : createTabCounter(identity.id, options.tabCount);
        const showTabs = () => {
          const tabs = counter?.count.getSnapshot() ?? 1;
          if (ctx.state.get().tabs !== tabs) ctx.state.update((s) => void (s.tabs = tabs));
        };
        const stopTabs = counter?.count.subscribe(showTabs);
        showTabs();
        return () => {
          stopTabs?.();
          counter?.close();
          stopStatuses();
          stopEnvironment();
          identity.close();
          ctx.state.update((s) => void (s.status = 'STOPPED'));
        };
      },
      control: (ctx) => {
        const recomputeStatus = (s: IGlobalStateData) => {
          s.status = derivePlatformStatus(s.units, s.pending.length, busyThreshold);
        };
        return {
          commands: {
            canAccept: (importance: TImportance) => canAccept(ctx.state.get().status, importance),
            beginWork(work) {
              if (!canAccept(ctx.state.get().status, work.importance)) return false;
              ctx.state.update((s) => {
                s.pending = s.pending.filter((p) => p.id !== work.id);
                s.pending.push({ ...work, label: work.label ?? null, startedAt: now() });
                recomputeStatus(s);
              });
              return true;
            },
            endWork(id: string) {
              if (!ctx.state.get().pending.some((p) => p.id === id)) return;
              ctx.state.update((s) => {
                s.pending = s.pending.filter((p) => p.id !== id);
                recomputeStatus(s);
              });
            },
            setReachable(reachable: boolean | null) {
              if (ctx.state.get().reachable === reachable) return;
              ctx.state.update((s) => {
                s.reachable = reachable;
                s.online = environment.online() && reachable !== false;
              });
            },
          },
          views: { state: ctx.state.readable },
        };
      },
    }),
    options.features,
  );
}
