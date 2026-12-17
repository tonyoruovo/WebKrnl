/**
 * @fileoverview
 * @summary The single lifecycle state machine shared by every unit.
 * @description
 * Implements docs/ARCHITECTURE.md §4 (amendment A8). Every subsystem and
 * feature moves through the same statuses, and the platform status is derived
 * from them, never set by hand.
 *
 * ```text
 *   UNINITIALIZED --> INITIALIZING --> READY <--> BUSY
 *                          |             |  ^
 *                          v             v  |  resume
 *                        FAILED <---- SUSPENDED
 *   READY/BUSY --> DEGRADED --> READY          any --> DESTROYING --> DESTROYED
 *   ```
 *
 * The kernel drives each unit's `Lifecycle`; applications only read
 * it, through `kernel.unit(id).lifecycle` or `kernel.statuses`.
 *
 * @example
 * Reacting to a unit becoming degraded
 * ```ts
 * const lifecycle = kernel.unit('storage').lifecycle;
 * lifecycle.subscribe(() => {
 *   const { status, offFeatures } = lifecycle.getSnapshot();
 *   if (status === 'DEGRADED') showBanner(`Storage running without: ${offFeatures.join(', ')}`);
 * });
 * ```
 *
 * @example
 * Checking a transition before asking for it
 * ```ts
 * import { canTransition } from '@webkrnl/core';
 *
 * canTransition('FAILED', 'INITIALIZING'); // true: a restart
 * canTransition('DESTROYED', 'READY');     // false: destroyed is final
 * ```
 *
 * @throws {IllegalTransitionError} From {@linkcode Lifecycle.transition} for any transition not in {@linkcode TRANSITIONS}.
 * @author MathAid
 */
