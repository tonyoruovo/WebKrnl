/**
 * @fileoverview
 * @module @webkrnl/state
 * @summary The public API of `@webkrnl/state`.
 * @description
 * Re-exports the Global State subsystem ({@linkcode createDevice}), its
 * status derivation and admission rules (`status.ts`), its environment
 * sources (`environment.ts`), tab identity (`tab-identity.ts`) and the tab
 * count (`tab-count.ts`).
 *
 * ```text
 *   @webkrnl/state
 *   +-- createDevice        the subsystem (id 'state/device', centralized, tab scope)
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
 * import { createDevice, type IDeviceControl } from '@webkrnl/state';
 *
 * const kernel = new Kernel([createDevice(), ...subsystems]);
 * await kernel.start();
 * kernel.unit<IDeviceControl>('state/device').control?.views.state.getSnapshot().status; // 'IDLE'
 * ```
 *
 * @example
 * Testing a subsystem under a busy platform
 * ```ts
 * import { createStaticEnvironment, createDevice } from '@webkrnl/state';
 * import { createTestPlatform } from '@webkrnl/core/testing';
 *
 * const platform = createTestPlatform([
 *   createDevice({ busyThreshold: 0, environment: createStaticEnvironment(), tabIdentity: false }),
 *   mySubsystem,
 * ]);
 * ```
 *
 * @see [Package README](../README.md)
 * @author MathAid
 */

export { createStaticEnvironment } from './environment';
export { createBrowserEnvironment } from './device.io';
export {
  DEFAULT_PROBE_INTERVALS,
  DEFAULT_PROBE_TIMEOUT_MS,
  DEFAULT_TAB_COUNT_INTERVAL_MS,
  DEVICE_ID,
  PROBE_MAX_BACKOFF_FACTOR,
  REACHABILITY_ID,
} from './device.const';
export { ProbeUrlError } from './device.error';
export { canAccept, isPlatformStatus, isProbeUrl } from './device.schema';
export { createDevice } from './device';
export type {
  IEnvironmentSource,
  IDeviceControl,
  IDeviceData,
  IDeviceOptions,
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
} from './device.types';
export { createReachabilityProbe } from './reachability';
export { derivePlatformStatus, summarizeUnits } from './status';
export { createTabCounter } from './tab-count';
export { resolveTabIdentity } from './tab-identity';
