/**
 * @fileoverview
 * @summary The constants of `@webkrnl/transport`.
 * @author MathAid
 */

import { namedValues } from '@webkrnl/core';

import type { THubPartition } from './hub.types';

/**
 * @summary The cookie's name.
 * @constant {'__platform_window'}
 * @public
 */
export const WINDOW_COOKIE = '__platform_window';

/** @internal */
export const HUB_CODES: Readonly<Record<THubPartition, string>> = Object.freeze({
  unknown: 'u',
  shared: 's',
  partitioned: 'p',
});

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
 * @summary The values of `WINDOW_MODES`, by name (C-06).
 * @description Code reads a value by its name, for example `WINDOW_MODE.IFRAME`,
 * in place of the string. The object is frozen.
 * @constant
 * @internal
 */
export const WINDOW_MODE = namedValues(WINDOW_MODES);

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
 * @summary The values of `HUB_PARTITIONS`, by name (C-06).
 * @description Code reads a value by its name, for example `HUB_PARTITION.UNKNOWN`,
 * in place of the string. The object is frozen.
 * @constant
 * @internal
 */
export const HUB_PARTITION = namedValues(HUB_PARTITIONS);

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
 * @summary The values of `WINDOW_CONNECTIONS`, by name (C-06).
 * @description Code reads a value by its name, for example `WINDOW_CONNECTION.IDLE`,
 * in place of the string. The object is frozen.
 * @constant
 * @internal
 */
export const WINDOW_CONNECTION = namedValues(WINDOW_CONNECTIONS);

/**
 * @summary Every relay status.
 * @description The values of {@linkcode TRelayStatus}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isRelayStatus} to test a value.
 * @constant
 * @internal
 */
export const RELAY_STATUSES = Object.freeze(['none', 'connected', 'disconnected'] as const);

/**
 * @summary The values of `RELAY_STATUSES`, by name (C-06).
 * @description Code reads a value by its name, for example `RELAY_STATUS.NONE`,
 * in place of the string. The object is frozen.
 * @constant
 * @internal
 */
export const RELAY_STATUS = namedValues(RELAY_STATUSES);

/**
 * @summary The id of the Notification subsystem (`@webkrnl/transport`).
 * @description `@webkrnl/transport` does not depend on `@webkrnl/transport`, so it keeps its own copy.
 * It must equal `NOTIFICATION_ID` of `@webkrnl/transport`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const NOTIFICATION_ID = 'notification';

/**
 * @summary The id of the Queue subsystem (`@webkrnl/transport`).
 * @description `@webkrnl/transport` does not depend on `@webkrnl/transport`, so it keeps its own copy.
 * It must equal `QUEUE_ID` of `@webkrnl/transport`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const QUEUE_ID = 'queue';

/**
 * @summary The id of the Realtime subsystem (`@webkrnl/transport`).
 * @description `@webkrnl/transport` does not depend on `@webkrnl/transport`, so it keeps its own copy.
 * It must equal `REALTIME_ID` of `@webkrnl/transport`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const REALTIME_ID = 'realtime';

/**
 * @summary The default wait before the first reconnection of a Window client, in milliseconds.
 * @constant
 * @internal
 */
export const DEFAULT_RECONNECT_BASE_MS = 500;

/**
 * @summary The default backoff formula of the reconnections of a Window client.
 * @constant
 * @internal
 */
export const DEFAULT_RECONNECT_STRATEGY = 'exponential-jitter' as const;
