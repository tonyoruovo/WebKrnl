/**
 * @fileoverview
 * @summary The run-time checks of `@webkrnl/notification`.
 * @author MathAid
 */
import { isOneOf } from '@webkrnl/core';

import { DELIVERY_OUTCOMES, BROADCAST_OUTCOMES } from './notification.const';
import type { TDeliveryOutcome, TBroadcastOutcome } from './notification.types';

/**
 * @summary Tells whether a value is a delivery outcome ({@linkcode TDeliveryOutcome}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isDeliveryOutcome('delivered'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isDeliveryOutcome('DELIVERED'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TDeliveryOutcome}.
 * @public
 */
export function isDeliveryOutcome(value: unknown): value is TDeliveryOutcome {
  return isOneOf(DELIVERY_OUTCOMES, value);
}

/**
 * @summary Tells whether a value is a broadcast outcome ({@linkcode TBroadcastOutcome}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isBroadcastOutcome('fanned-out'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isBroadcastOutcome('FANNED-OUT'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TBroadcastOutcome}.
 * @public
 */
export function isBroadcastOutcome(value: unknown): value is TBroadcastOutcome {
  return isOneOf(BROADCAST_OUTCOMES, value);
}
