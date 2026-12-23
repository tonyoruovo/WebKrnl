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
