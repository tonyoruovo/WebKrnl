/**
 * @fileoverview
 * @summary Runs one unit: its lifecycle, context, processors, features and teardown.
 * @description
 * Internal to the kernel; only {@linkcode StatePersistence} is public (it is
 * re-exported from `kernel.ts`). One {@linkcode UnitRuntime} exists per
 * subsystem and per feature. It implements the lifecycle rules of
 * docs/ARCHITECTURE.md §3 and §4:
 *
 * ```text
 *   start():  INITIALIZING --> restore persisted state (first start only)
 *                          --> start processors
 *                          --> init(ctx)            (may return a disposer)
 *                          --> start features       (a failing feature does not fail the parent)
 *                          --> control(ctx)
 *                          --> READY, or DEGRADED when a feature is off
 *             any throw    --> teardown --> FAILED
 *
 *   teardown: halt features (reverse) --> disposers (reverse)
 *             --> stop processors (reverse) --> abort ctx.signal
 *   ```
 *
 * @example
 * Persisting unit state to localStorage
 * ```ts
 * import { Kernel, type StatePersistence } from '@webkrnl/core';
 *
 * const persistence: StatePersistence = {
 *   load: (id) => JSON.parse(localStorage.getItem(`unit:${id}`) ?? 'null') ?? undefined,
 *   save: (id, state) => localStorage.setItem(`unit:${id}`, JSON.stringify(state)),
 * };
 * const kernel = new Kernel(subsystems, { persistence });
 * ```
 *
 * @author MathAid
 */
