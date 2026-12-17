/**
 * @fileoverview
 * @summary The constants of `@webkrnl/hub`.
 * @author MathAid
 */

import type { THubPartition } from './hub.types';

/**
 * @summary The cookie's name.
 * @constant {'__platform_window'}
 * @public
 */
export const WINDOW_COOKIE = '__platform_window';

/** @internal */
export const HUB_CODES: Readonly<Record<THubPartition, string>> = {
  unknown: 'u',
  shared: 's',
  partitioned: 'p',
};

/**
 * @summary The tag every hub message carries, so other `postMessage` traffic is ignored.
 * @constant {'__platform_hub'}
 * @public
 */
export const HUB_TAG = '__platform_hub';

/**
 * @summary The default `BroadcastChannel` name the hubs share.
 * @constant {'__platform_window'}
 * @public
 */
export const DEFAULT_CHANNEL = '__platform_window';

/**
 * @summary The id the Window transport registers under.
 * @constant {'window'}
 * @public
 */
export const WINDOW_TRANSPORT_ID = 'window';
