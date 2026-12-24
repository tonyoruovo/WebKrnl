/**
 * @fileoverview
 * @summary The run-time checks of `@webkrnl/transport`.
 * @author MathAid
 */
import { isOneOf, ValidationError, isPOJO } from '@webkrnl/core';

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
  IConnectionChanged,
  IFrame,
  IRealtimeMessage,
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

/**
 * @summary Tells whether a value is an {@linkcode IFrame}.
 * @description A frame crosses the socket between the client and the server. Check a value that comes from outside the program before you use it.
 * @example
 * Example 1: A valid value
 * ```ts
 * isFrame(createFrame({ type: 'subscribe', topic: 'chat' })); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isFrame({ type: 'join', topic: 'chat' }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode IFrame}.
 * @public
 */
export function isFrame(value: unknown): value is IFrame {
  return (
    isPOJO(value) &&
    isFrameType(value.type) &&
    (value.topic === undefined || typeof value.topic === 'string') &&
    (value.data === undefined || true)
  );
}

/**
 * @summary Throws when a value is not an {@linkcode IFrame}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertFrame(value); // value is now typed as IFrame
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertFrame({ type: 'join', topic: 'chat' }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode IFrame}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode IFrame}.
 * @public
 */
export function assertFrame(value: unknown): asserts value is IFrame {
  if (!isFrame(value)) throw new ValidationError('IFrame');
}

/**
 * @summary Tells whether a value is an {@linkcode IRealtimeMessage}.
 * @description It is a message that the server sent on a topic. Realtime gives it to the app. Check a value that comes from outside the program before you use it.
 * @example
 * Example 1: A valid value
 * ```ts
 * isRealtimeMessage(createRealtimeMessage({ topic: 'chat', data: 'hi', receivedAt: 1 })); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isRealtimeMessage({ topic: '', data: 'hi', receivedAt: 1 }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode IRealtimeMessage}.
 * @public
 */
export function isRealtimeMessage(value: unknown): value is IRealtimeMessage {
  return (
    isPOJO(value) &&
    typeof value.topic === 'string' &&
    value.topic.length > 0 &&
    'data' in value &&
    typeof value.receivedAt === 'number' &&
    Number.isFinite(value.receivedAt) &&
    value.receivedAt >= 0
  );
}

/**
 * @summary Throws when a value is not an {@linkcode IRealtimeMessage}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertRealtimeMessage(value); // value is now typed as IRealtimeMessage
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertRealtimeMessage({ topic: '', data: 'hi', receivedAt: 1 }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode IRealtimeMessage}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode IRealtimeMessage}.
 * @public
 */
export function assertRealtimeMessage(value: unknown): asserts value is IRealtimeMessage {
  if (!isRealtimeMessage(value)) throw new ValidationError('IRealtimeMessage');
}

/**
 * @summary Tells whether a value is an {@linkcode IConnectionChanged}.
 * @description It is the payload of the `realtime:connection-changed` broadcast. Check a value that comes from outside the program before you use it.
 * @example
 * Example 1: A valid value
 * ```ts
 * isConnectionChanged(createConnectionChanged({ from: 'connecting', to: 'open' })); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isConnectionChanged({ from: 'connecting', to: 'online', attempts: 0 }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode IConnectionChanged}.
 * @public
 */
export function isConnectionChanged(value: unknown): value is IConnectionChanged {
  return (
    isPOJO(value) &&
    isRealtimeStatus(value.from) &&
    isRealtimeStatus(value.to) &&
    Number.isInteger(value.attempts) &&
    (value.attempts as number) >= 0
  );
}

/**
 * @summary Throws when a value is not an {@linkcode IConnectionChanged}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertConnectionChanged(value); // value is now typed as IConnectionChanged
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertConnectionChanged({ from: 'connecting', to: 'online', attempts: 0 }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode IConnectionChanged}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode IConnectionChanged}.
 * @public
 */
export function assertConnectionChanged(value: unknown): asserts value is IConnectionChanged {
  if (!isConnectionChanged(value)) throw new ValidationError('IConnectionChanged');
}
