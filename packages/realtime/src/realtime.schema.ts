/**
 * @fileoverview
 * @summary The run-time checks of `@webkrnl/realtime`.
 * @author MathAid
 */
import { isOneOf } from '@webkrnl/core';

import {
  REALTIME_STATUSES,
  REALTIME_TRANSPORTS,
  FRAME_TYPES,
  PRESENCE_STATUSES,
  SOCKET_AUTHS,
} from './realtime.const';
import type {
  TRealtimeStatus,
  TRealtimeTransport,
  TFrameType,
  TPresenceStatus,
  TSocketAuth,
} from './realtime.types';

/**
 * @summary Tells whether a value is a realtime status ({@linkcode TRealtimeStatus}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isRealtimeStatus('connecting'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isRealtimeStatus('CONNECTING'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TRealtimeStatus}.
 * @public
 */
export function isRealtimeStatus(value: unknown): value is TRealtimeStatus {
  return isOneOf(REALTIME_STATUSES, value);
}

/**
 * @summary Tells whether a value is a realtime transport ({@linkcode TRealtimeTransport}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isRealtimeTransport('socket'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isRealtimeTransport('SOCKET'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TRealtimeTransport}.
 * @public
 */
export function isRealtimeTransport(value: unknown): value is TRealtimeTransport {
  return isOneOf(REALTIME_TRANSPORTS, value);
}

/**
 * @summary Tells whether a value is a frame type ({@linkcode TFrameType}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isFrameType('subscribe'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isFrameType('SUBSCRIBE'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TFrameType}.
 * @public
 */
export function isFrameType(value: unknown): value is TFrameType {
  return isOneOf(FRAME_TYPES, value);
}

/**
 * @summary Tells whether a value is a presence status ({@linkcode TPresenceStatus}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isPresenceStatus('online'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isPresenceStatus('ONLINE'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TPresenceStatus}.
 * @public
 */
export function isPresenceStatus(value: unknown): value is TPresenceStatus {
  return isOneOf(PRESENCE_STATUSES, value);
}

/**
 * @summary Tells whether a value is a socket auth ({@linkcode TSocketAuth}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isSocketAuth('query'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isSocketAuth('QUERY'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TSocketAuth}.
 * @public
 */
export function isSocketAuth(value: unknown): value is TSocketAuth {
  return isOneOf(SOCKET_AUTHS, value);
}
