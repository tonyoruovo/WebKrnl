/**
 * @fileoverview
 * @summary The constants of `@webkrnl/notification`.
 * @author MathAid
 */

/**
 * @summary The id the Notification Center registers under.
 * @constant {'notification'}
 * @public
 */
export const NOTIFICATION_ID = 'notification';

/**
 * @summary Every circuit status.
 * @description The values of {@linkcode TCircuitStatus}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isCircuitStatus} to test a value.
 * @constant
 * @internal
 */
export const CIRCUIT_STATUSES = Object.freeze(['CLOSED', 'OPEN', 'HALF_OPEN'] as const);

/**
 * @summary Every delivery outcome.
 * @description The values of {@linkcode TDeliveryOutcome}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isDeliveryOutcome} to test a value.
 * @constant
 * @internal
 */
export const DELIVERY_OUTCOMES = Object.freeze(['delivered', 'failed', 'skipped'] as const);

/**
 * @summary Every broadcast outcome.
 * @description The values of {@linkcode TBroadcastOutcome}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isBroadcastOutcome} to test a value.
 * @constant
 * @internal
 */
export const BROADCAST_OUTCOMES = Object.freeze(['fanned-out', 'rejected'] as const);
