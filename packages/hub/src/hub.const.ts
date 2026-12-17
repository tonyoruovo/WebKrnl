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

/**
 * @summary Every window mode.
 * @description The values of {@linkcode TWindowMode}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isWindowMode} to test a value.
 * @constant
 * @internal
 */
export const WINDOW_MODES = Object.freeze(['iframe', 'direct', 'single-origin'] as const);

/**
 * @summary Every window reach.
 * @description The values of {@linkcode TWindowReach}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isWindowReach} to test a value.
 * @constant
 * @internal
 */
export const WINDOW_REACHES = Object.freeze(['site', 'origin', 'unknown'] as const);

/**
 * @summary Every hub partition.
 * @description The values of {@linkcode THubPartition}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isHubPartition} to test a value.
 * @constant
 * @internal
 */
export const HUB_PARTITIONS = Object.freeze(['unknown', 'shared', 'partitioned'] as const);

/**
 * @summary Every window connection.
 * @description The values of {@linkcode TWindowConnection}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isWindowConnection} to test a value.
 * @constant
 * @internal
 */
export const WINDOW_CONNECTIONS = Object.freeze([
  'idle',
  'connecting',
  'connected',
  'disconnected',
  'closed',
] as const);

/**
 * @summary Every relay status.
 * @description The values of {@linkcode TRelayStatus}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isRelayStatus} to test a value.
 * @constant
 * @internal
 */
export const RELAY_STATUSES = Object.freeze(['none', 'connected', 'disconnected'] as const);
