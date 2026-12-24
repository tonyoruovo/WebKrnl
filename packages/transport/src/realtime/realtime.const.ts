import { namedValues } from '@webkrnl/core';

/**
 * @fileoverview
 * @summary The constants of `@webkrnl/transport`.
 * @author MathAid
 */

/**
 * @summary The reserved topic of Global envelopes.
 * @public
 */
export const GLOBAL_TOPIC = 'platform:global';

/**
 * @summary The Storage collection of the outbox.
 * @public
 */
export const GLOBAL_OUTBOX = 'realtime.global-outbox';

/**
 * @summary The id of the Realtime subsystem.
 * @public
 */
export const REALTIME_ID = 'realtime';

/**
 * @summary The Tab broadcast after each change of the socket status. The payload is a {@linkcode IConnectionChanged}.
 * @public
 */
export const REALTIME_CONNECTION_CHANGED = 'realtime:connection-changed';

/**
 * @summary The Tab broadcast for each message to a topic subscribed with `broadcast: true`. The payload is a {@linkcode IRealtimeMessage}.
 * @public
 */
export const REALTIME_MESSAGE = 'realtime:message';

/**
 * @summary Every realtime status.
 * @description The values of {@linkcode TRealtimeStatus}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isRealtimeStatus} to test a value.
 * @constant
 * @internal
 */
export const REALTIME_STATUSES = Object.freeze([
  'connecting',
  'open',
  'closing',
  'closed',
  'reconnecting',
] as const);

/**
 * @summary The values of `REALTIME_STATUSES`, by name (C-06).
 * @description Code reads a value by its name, for example `REALTIME_STATUS.CONNECTING`,
 * in place of the string. The object is frozen.
 * @constant
 * @internal
 */
export const REALTIME_STATUS = namedValues(REALTIME_STATUSES);

/**
 * @summary Every realtime transport.
 * @description The values of {@linkcode TRealtimeTransport}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isRealtimeTransport} to test a value.
 * @constant
 * @internal
 */
export const REALTIME_TRANSPORTS = Object.freeze(['socket', 'http', 'none'] as const);

/**
 * @summary The values of `REALTIME_TRANSPORTS`, by name (C-06).
 * @description Code reads a value by its name, for example `REALTIME_TRANSPORT.SOCKET`,
 * in place of the string. The object is frozen.
 * @constant
 * @internal
 */
export const REALTIME_TRANSPORT = namedValues(REALTIME_TRANSPORTS);

/**
 * @summary Every frame type.
 * @description The values of {@linkcode TFrameType}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isFrameType} to test a value.
 * @constant
 * @internal
 */
export const FRAME_TYPES = Object.freeze([
  'subscribe',
  'unsubscribe',
  'publish',
  'message',
  'ping',
  'pong',
  'presence',
  'auth',
  'ack',
] as const);

/**
 * @summary The values of `FRAME_TYPES`, by name (C-06).
 * @description Code reads a value by its name, for example `FRAME_TYPE.SUBSCRIBE`,
 * in place of the string. The object is frozen.
 * @constant
 * @internal
 */
export const FRAME_TYPE = namedValues(FRAME_TYPES);

/**
 * @summary Every presence status.
 * @description The values of {@linkcode TPresenceStatus}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isPresenceStatus} to test a value.
 * @constant
 * @internal
 */
export const PRESENCE_STATUSES = Object.freeze(['online', 'away', 'offline'] as const);

/**
 * @summary The values of `PRESENCE_STATUSES`, by name (C-06).
 * @description Code reads a value by its name, for example `PRESENCE_STATUS.OFFLINE`,
 * in place of the string. The object is frozen.
 * @constant
 * @internal
 */
export const PRESENCE_STATUS = namedValues(PRESENCE_STATUSES);

/**
 * @summary Every socket auth.
 * @description The values of {@linkcode TSocketAuth}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isSocketAuth} to test a value.
 * @constant
 * @internal
 */
export const SOCKET_AUTHS = Object.freeze(['query', 'message'] as const);

/**
 * @summary The id of the Auth subsystem (`@webkrnl/security`).
 * @description `@webkrnl/transport` does not depend on `@webkrnl/security`, so it keeps its own copy.
 * It must equal `AUTH_ID` of `@webkrnl/security`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const AUTH_ID = 'security/auth';

/**
 * @summary The id of the Global State subsystem (`@webkrnl/state`).
 * @description `@webkrnl/transport` does not depend on `@webkrnl/state`, so it keeps its own copy.
 * It must equal `DEVICE_ID` of `@webkrnl/state`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const DEVICE_ID = 'state/device';

/**
 * @summary The id of the Network subsystem (`@webkrnl/transport`).
 * @description `@webkrnl/transport` does not depend on `@webkrnl/transport`, so it keeps its own copy.
 * It must equal `NETWORK_ID` of `@webkrnl/transport`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const NETWORK_ID = 'network';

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
 * @summary The id of the Storage subsystem (`@webkrnl/state`).
 * @description `@webkrnl/transport` does not depend on `@webkrnl/state`, so it keeps its own copy.
 * It must equal `STORAGE_ID` of `@webkrnl/state`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const STORAGE_ID = 'state/storage';

/**
 * @summary The id of the socket processor, which holds the WebSocket in a worker.
 * @constant
 * @internal
 */
export const SOCKET_PROCESSOR_ID = 'socket';

/**
 * @summary The id of the processor of the Global scope.
 * @constant
 * @internal
 */
export const GLOBAL_PROCESSOR_ID = 'global';

/**
 * @summary The default wait before the first reconnection, in milliseconds.
 * @constant
 * @internal
 */
export const DEFAULT_RECONNECT_BASE_MS = 500;

/**
 * @summary The default backoff formula of the reconnections.
 * @constant
 * @internal
 */
export const DEFAULT_RECONNECT_STRATEGY = 'exponential-jitter' as const;

/**
 * @summary The WebSocket close codes that Realtime sends and reads (RFC 6455, section 7.4.1).
 * @description `NORMAL` (1000) ends a socket on purpose. `GOING_AWAY` (1001) ends it because the platform went offline.
 * @constant
 * @internal
 */
export const CLOSE_CODE = Object.freeze({ NORMAL: 1000, GOING_AWAY: 1001 } as const);
