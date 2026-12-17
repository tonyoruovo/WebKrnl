/**
 * @fileoverview
 * @summary The worker budget: how many physical workers the platform may run.
 * @description
 * Implements docs/ARCHITECTURE.md §8.5: at most
 * `clamp(navigator.hardwareConcurrency - 1, 1, maxWorkers)` physical workers.
 * A shared worker counts once per key, however many processors use it.
 * When the budget is used up, a processor falls back to its next host.
 *
 * ```text
 *   cores   limit (maxWorkers = 4)
 *   1, 2    1
 *   3       2
 *   4       3
 *   8+      4
 *   ```
 *
 * @example
 * The default budget for this device
 * ```ts
 * import { WorkerBudget } from '@webkrnl/core';
 *
 * const budget = WorkerBudget.forDevice(); // e.g. 4 on an 8-core laptop
 * ```
 *
 * @example
 * Limiting workers on a low-end device
 * ```ts
 * new Kernel(subsystems, { processors: { budget: new WorkerBudget(1) } });
 * ```
 *
 * @author MathAid
 */
