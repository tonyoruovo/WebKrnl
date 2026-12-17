/**
 * @fileoverview
 * @summary The constants of `@webkrnl/realtime`.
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
