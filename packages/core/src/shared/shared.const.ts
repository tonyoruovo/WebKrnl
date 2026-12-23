/**
 * @fileoverview
 * @summary The constants of `@webkrnl/core` that more than one module uses: the statuses of a circuit breaker, the text directions and the DOM event names.
 * @author MathAid
 */

import { namedValues } from './shared.utils';

/**
 * @summary Every status of a circuit breaker.
 * @description The values of {@linkcode TCircuitStatus}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isCircuitStatus} to test a value.
 * Network and the Notification Center share it (CC-09 item 1.3).
 * @constant
 * @internal
 */
export const CIRCUIT_STATUSES = Object.freeze(['closed', 'open', 'half-open'] as const);

/**
 * @summary The values of `CIRCUIT_STATUSES`, by name (C-06).
 * @description Code reads a value by its name, for example `CIRCUIT_STATUS.CLOSED`,
 * in place of the string. The object is frozen.
 * @example
 * Reading a value by name
 * ```ts
 * if (breaker.status === CIRCUIT_STATUS.OPEN) return false;
 * ```
 * @constant
 * @public
 */
export const CIRCUIT_STATUS = namedValues(CIRCUIT_STATUSES);

/**
 * @summary Every direction of text.
 * @description The values of {@linkcode TTextDirection}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isTextDirection} to test a value.
 * The Design System and Translation share it (CC-09 item 3.7).
 * @constant
 * @internal
 */
export const TEXT_DIRECTIONS = Object.freeze(['ltr', 'rtl'] as const);

/**
 * @summary The values of `TEXT_DIRECTIONS`, by name (C-06).
 * @description Code reads a value by its name, for example `TEXT_DIRECTION.RTL`,
 * in place of the string. The object is frozen.
 * @example
 * Reading a value by name
 * ```ts
 * document.documentElement.dir = rtl ? TEXT_DIRECTION.RTL : TEXT_DIRECTION.LTR;
 * ```
 * @constant
 * @public
 */
export const TEXT_DIRECTION = namedValues(TEXT_DIRECTIONS);

/**
 * @summary The DOM events that `core` listens to, by name (C-06).
 * @description The first argument of `addEventListener` and `removeEventListener`.
 * @constant
 * @internal
 */
export const DOM_EVENT = namedValues([
  'abort',
  'connect',
  'error',
  'message',
  'messageerror',
  'navigatesuccess',
  'popstate',
] as const);
