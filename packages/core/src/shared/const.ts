/**
 * @fileoverview
 * @summary The constants of `@webkrnl/core` that more than one package uses: the statuses of a circuit breaker.
 * @author MathAid
 */

/**
 * @summary Every status of a circuit breaker.
 * @description The values of {@linkcode TCircuitStatus}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isCircuitStatus} to test a value.
 * Network and the Notification Center share it (CC-09 item 1.3).
 * @constant
 * @internal
 */
export const CIRCUIT_STATUSES = Object.freeze(['closed', 'open', 'half-open'] as const);
