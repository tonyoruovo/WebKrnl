/**
 * @fileoverview
 * @summary The constants of `@webkrnl/server-core`: the reserved topics, the frame types, the close codes and the defaults.
 * @author MathAid
 */

import { namedValues } from '@webkrnl/core';

/**
 * @summary The reserved topic of Global broadcasts: `platform:global`.
 * @description The audience is the other connections of the same user
 * (docs/WIRE-PROTOCOL.md §2). It equals `GLOBAL_TOPIC` of `@webkrnl/transport`.
 * @constant {'platform:global'}
 * @public
 */
export const GLOBAL_TOPIC = 'platform:global';

/**
 * @summary The start of the reserved topics of the Window relay: `platform:window:`.
 * @description The window id follows it. The audience is the other
 * connections of the same user that subscribed to the same window id.
 * @constant {'platform:window:'}
 * @public
 */
export const WINDOW_TOPIC_PREFIX = 'platform:window:';

/**
 * @summary The start of every reserved topic: `platform:`.
 * @description A topic with this start that is not {@linkcode GLOBAL_TOPIC}
 * and not a window topic is refused.
 * @constant {'platform:'}
 * @internal
 */
export const RESERVED_PREFIX = 'platform:';

/**
 * @summary The frame types of the protocol.
 * @description The values of `TServerFrameType`, in a fixed order. The tuple is frozen.
 * @constant
 * @internal
 */
export const SERVER_FRAME_TYPES = Object.freeze([
  'auth',
  'subscribe',
  'unsubscribe',
  'publish',
  'message',
  'ack',
  'ping',
  'pong',
] as const);

/**
 * @summary The frame types, by name (C-06).
 * @constant
 * @internal
 */
export const SERVER_FRAME_TYPE = namedValues(SERVER_FRAME_TYPES);

/**
 * @summary The close codes that the handler uses.
 * @description
 * `NORMAL` (1000), `GOING_AWAY` (1001: the server stops), `TOO_BIG` (1009: a
 * frame is larger than `maxFrameBytes`), `UNAUTHORIZED` (4401: the token was
 * refused, or another user authenticated on the socket) and `AUTH_TIMEOUT`
 * (4408: no identity in time). The object is public, so it is frozen.
 * @constant
 * @public
 */
export const SERVER_CLOSE_CODE = Object.freeze({
  NORMAL: 1000,
  GOING_AWAY: 1001,
  TOO_BIG: 1009,
  UNAUTHORIZED: 4401,
  AUTH_TIMEOUT: 4408,
} as const);

/**
 * @summary The defaults of the options of {@linkcode createServerCore}.
 * @description
 * `socketPath` `/socket`, `httpPath` `/global`, `authTimeoutMs` 5 000,
 * `pollTimeoutMs` 25 000, `maxFrameBytes` 1 MiB, `maxLog` 1 000 envelopes,
 * `logTtlMs` 60 000. The object is public, so it is frozen.
 * @constant
 * @public
 */
export const SERVER_CORE_DEFAULTS = Object.freeze({
  socketPath: '/socket',
  httpPath: '/global',
  authTimeoutMs: 5_000,
  pollTimeoutMs: 25_000,
  maxFrameBytes: 1_048_576,
  maxLog: 1_000,
  logTtlMs: 60_000,
} as const);

/**
 * @summary The most frames that a socket can send before its identity is known: 100.
 * @description The handler keeps them in order and runs them after the authentication. It drops the frames after this number.
 * @constant {100}
 * @internal
 */
export const MAX_PENDING_FRAMES = 100;
