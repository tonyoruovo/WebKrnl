/**
 * @fileoverview
 * @module @webkrnl/global-state
 * @summary The public API of `@webkrnl/global-state`.
 * @description
 * Re-exports the Global State subsystem ({@linkcode createGlobalState}), its
 * status derivation and admission rules (`status.ts`), its environment
 * sources (`environment.ts`), tab identity (`tab-identity.ts`) and the tab
 * count (`tab-count.ts`).
 *
 * ```text
 *   @webkrnl/global-state
 *   +-- createGlobalState        the subsystem (id 'global-state', centralized, tab scope)
 *   +-- derivePlatformStatus     INITIALIZING | IDLE | BUSY | DEGRADED (| STOPPED)
 *   +-- canAccept                admission by importance
 *   +-- createBrowserEnvironment / createStaticEnvironment
 *   +-- createReachabilityProbe  a feature: does the server answer? (online, reachable)
 *   +-- resolveTabIdentity       unique per tab, stable across reloads
 *   +-- createTabCounter         the open tabs of this origin (Web Locks)
 *   ```
 *
 * @example
 * Booting the platform with Global State
 * ```ts
 * import { Kernel } from '@webkrnl/core';
 * import { createGlobalState, type IGlobalStateControl } from '@webkrnl/global-state';
 *
 * const kernel = new Kernel([createGlobalState(), ...subsystems]);
 * await kernel.start();
 * kernel.unit<IGlobalStateControl>('global-state').control?.views.state.getSnapshot().status; // 'IDLE'
 * ```
 *
 * @example
 * Testing a subsystem under a busy platform
 * ```ts
 * import { createStaticEnvironment, createGlobalState } from '@webkrnl/global-state';
 * import { createTestPlatform } from '@webkrnl/core/testing';
 *
 * const platform = createTestPlatform([
 *   createGlobalState({ busyThreshold: 0, environment: createStaticEnvironment(), tabIdentity: false }),
 *   mySubsystem,
 * ]);
 * ```
 *
 * @see [Package README](../README.md)
 * @author MathAid
 */

export { createStaticEnvironment } from './environment';
export { createBrowserEnvironment } from './global-state.io';
export {
  DEFAULT_PROBE_INTERVALS,
  DEFAULT_PROBE_TIMEOUT_MS,
  DEFAULT_TAB_COUNT_INTERVAL_MS,
  GLOBAL_STATE_ID,
  PROBE_MAX_BACKOFF_FACTOR,
  REACHABILITY_ID,
} from './global-state.const';
export { ProbeUrlError } from './global-state.error';
export { canAccept, isPlatformStatus, isProbeUrl } from './global-state.schema';
export { createGlobalState } from './global-state';
export type {
  IEnvironmentSource,
  IGlobalStateControl,
  IGlobalStateData,
  IGlobalStateOptions,
  IPendingWork,
  IReachabilityControl,
  IReachabilityData,
  IReachabilityOptions,
  TPlatformStatus,
  TProbeBandwidthMode,
  IStaticEnvironment,
  ITabChannel,
  ITabCountOptions,
  ITabCounter,
  TTabIdStorage,
  ITabIdentity,
  ITabIdentityOptions,
  ITabLocks,
  ITabPage,
  IUnitSummary,
} from './global-state.types';
export { createReachabilityProbe } from './reachability';
export { derivePlatformStatus, summarizeUnits } from './status';
export { createTabCounter } from './tab-count';
export { resolveTabIdentity } from './tab-identity';
