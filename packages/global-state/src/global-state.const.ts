/**
 * @fileoverview
 * @summary The constants of `@webkrnl/global-state`.
 * @author MathAid
 */

import { namedValues } from '@webkrnl/core';

/**
 * @summary The id Global State registers under.
 * @constant {'global-state'}
 * @public
 */
export const GLOBAL_STATE_ID = 'global-state';

/** @summary The prefix of the lock of each tab. @internal */
export const LOCK_PREFIX = 'platform:tab:';

/** @summary The channel tabs tell each other about changes on. @internal */
export const TAB_COUNT_CHANNEL = 'platform:tabs';

/** @summary The storage key of the tab id. @internal */
export const STORAGE_KEY = 'platform:tab-id';

/** @summary The channel tabs probe each other on. @internal */
export const TAB_IDENTITY_CHANNEL = 'platform:tab-identity';

/**
 * @summary The prefix of the lock that the tab identity holds for its id (CC-36).
 * @description It is not {@linkcode LOCK_PREFIX}, so the tab count does not count it.
 * @internal
 */
export const TAB_ID_LOCK_PREFIX = 'platform:tab-id:';

/**
 * @summary The default time between two counts of the tabs, with Web Locks: 30 000 ms.
 * @constant {30000}
 * @public
 */
export const DEFAULT_TAB_COUNT_INTERVAL_MS = 30_000;

/**
 * @summary Every platform status.
 * @description The values of {@linkcode TPlatformStatus}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isPlatformStatus} to test a value.
 * @constant
 * @internal
 */
export const PLATFORM_STATUSES = Object.freeze([
  'INITIALIZING',
  'IDLE',
  'BUSY',
  'DEGRADED',
  'STOPPED',
] as const);

/**
 * @summary The DOM events that Global State listens to, by name (C-06).
 * @description The first argument of `addEventListener` and `removeEventListener`.
 * @constant
 * @internal
 */
export const DOM_EVENT = namedValues([
  'message',
  'offline',
  'online',
  'pagehide',
  'pageshow',
  'visibilitychange',
] as const);

/**
 * @summary The id of the reachability probe, a feature of Global State (CC-15).
 * @description The kernel knows the feature as `global-state/reachability`.
 * @constant {'reachability'}
 * @public
 */
export const REACHABILITY_ID = 'reachability';

/**
 * @summary The id of Settings, which gives the data saver to the probe.
 * @description It must equal `SETTINGS_ID` of `@webkrnl/settings`. Global
 * State does not import Settings (ARCHITECTURE §10.1).
 * @constant {'settings'}
 * @internal
 */
export const SETTINGS_ID = 'settings';

/**
 * @summary The default time between two checks of the probe, for each bandwidth mode of Settings.
 * @description
 * `FULL`: 30 000 ms. `CONSERVATIVE`: 120 000 ms. `MINIMAL`: 300 000 ms. With
 * the data saver of Settings on, the probe uses the `MINIMAL` value. Without
 * Settings, it uses the `FULL` value. While the server is not reached, the
 * time doubles after each failure, up to {@linkcode PROBE_MAX_BACKOFF_FACTOR}
 * times the value. The object is public, so it is frozen.
 * @constant
 * @public
 */
export const DEFAULT_PROBE_INTERVALS = Object.freeze({
  FULL: 30_000,
  CONSERVATIVE: 120_000,
  MINIMAL: 300_000,
} as const);

/**
 * @summary The default time that the probe waits for an answer: 10 000 ms.
 * @description After this time the request stops, and the server counts as not reached.
 * @constant {10000}
 * @public
 */
export const DEFAULT_PROBE_TIMEOUT_MS = 10_000;

/**
 * @summary The longest wait between two checks while the server is not reached, as a multiple of the interval: 8.
 * @constant {8}
 * @public
 */
export const PROBE_MAX_BACKOFF_FACTOR = 8;

/**
 * @summary The bandwidth modes of Settings, as the probe reads them.
 * @description The values of {@linkcode TProbeBandwidthMode}. The tuple is frozen.
 * @constant
 * @internal
 */
export const PROBE_BANDWIDTH_MODES = Object.freeze(['FULL', 'CONSERVATIVE', 'MINIMAL'] as const);
