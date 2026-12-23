/**
 * @fileoverview
 * @summary The platform status, derived from every unit's lifecycle and from pending work.
 * @description
 * Implements the derivation of docs/ARCHITECTURE.md §10.1. The platform
 * status is never set by hand:
 *
 * ```text
 *   any unit INITIALIZING (or not started yet)          --> INITIALIZING
 *   any unit FAILED, DEGRADED, or waiting for a dep     --> DEGRADED
 *   any unit BUSY, or pending work > busy threshold     --> BUSY
 *   otherwise                                           --> IDLE
 *   after shutdown                                      --> STOPPED
 *   ```
 *
 * Admission follows the status: `CRITICAL` work is always accepted, nothing
 * else while `BUSY`, no `LOW` work while `DEGRADED`, nothing once `STOPPED`.
 *
 * @example
 * Deriving a status from the kernel's statuses
 * ```ts
 * import { derivePlatformStatus, summarizeUnits } from '@webkrnl/global-state';
 *
 * const summary = summarizeUnits(kernel.statuses.getSnapshot());
 * derivePlatformStatus(summary, 0, 50); // 'IDLE', 'BUSY', 'DEGRADED' or 'INITIALIZING'
 * ```
 *
 * @example
 * Checking admission
 * ```ts
 * import { canAccept } from '@webkrnl/global-state';
 *
 * canAccept('BUSY', 'CRITICAL'); // true
 * canAccept('BUSY', 'HIGH');     // false
 * ```
 *
 * @author MathAid
 */

import type { ILifecycleSnapshot } from '@webkrnl/core';
import { UNIT_STATUS } from '@webkrnl/core';

import type { IUnitSummary, TPlatformStatus } from '../global-state.types';

/**
 * @summary Counts units by condition.
 *
 * @description
 * Skips `excludeId` (Global State leaves itself out) and units being or
 * already destroyed. Suspended units are counted in `total` only: a unit
 * suspended because its dependency failed is reflected by that dependency.
 *
 * @example
 * Example 1: Summarizing the kernel's statuses
 * ```ts
 * summarizeUnits(kernel.statuses.getSnapshot());
 * ```
 *
 * @example
 * Example 2: Leaving one unit out
 * ```ts
 * summarizeUnits(ctx.statuses.getSnapshot(), ctx.id);
 * ```
 *
 * @param {Readonly<Record<string, ILifecycleSnapshot>>} statuses Every unit's lifecycle, by id.
 * @param {string} [excludeId] A unit to leave out.
 * @returns {IUnitSummary} The counts.
 *
 * @public
 */
export function summarizeUnits(
  statuses: Readonly<Record<string, ILifecycleSnapshot>>,
  excludeId?: string,
): IUnitSummary {
  const summary = {
    total: 0,
    running: 0,
    busy: 0,
    degraded: 0,
    failed: 0,
    waiting: 0,
    initializing: 0,
  };
  for (const [id, { status, waitingFor }] of Object.entries(statuses)) {
    // A unit that is switched off on purpose (ARCHITECTURE §24.1) does not count.
    if (
      id === excludeId ||
      status === UNIT_STATUS.DISABLED ||
      status === UNIT_STATUS.DESTROYING ||
      status === UNIT_STATUS.DESTROYED
    )
      continue;
    summary.total += 1;
    if (
      status === UNIT_STATUS.READY ||
      status === UNIT_STATUS.BUSY ||
      status === UNIT_STATUS.DEGRADED
    )
      summary.running += 1;
    if (status === UNIT_STATUS.BUSY) summary.busy += 1;
    if (status === UNIT_STATUS.DEGRADED) summary.degraded += 1;
    if (status === UNIT_STATUS.FAILED) summary.failed += 1;
    if (status === UNIT_STATUS.INITIALIZING) summary.initializing += 1;
    if (status === UNIT_STATUS.UNINITIALIZED) {
      if (waitingFor.length > 0) summary.waiting += 1;
      else summary.initializing += 1;
    }
  }
  return summary;
}

/**
 * @summary Derives the platform status.
 *
 * @description
 * Applies the rules in the file overview, in order: initializing first,
 * then degraded, then busy, then idle.
 *
 * @example
 * Example 1: Too much pending work
 * ```ts
 * derivePlatformStatus(healthySummary, 80, 50); // 'BUSY'
 * ```
 *
 * @example
 * Example 2: A failed unit outweighs a busy one
 * ```ts
 * derivePlatformStatus({ ...healthySummary, failed: 1, busy: 2 }, 0, 50); // 'DEGRADED'
 * ```
 *
 * @param {IUnitSummary} summary The unit counts.
 * @param {number} pendingWork Work items in progress.
 * @param {number} busyThreshold Pending work above which the platform is `BUSY`.
 * @returns {TPlatformStatus} The status. Never `STOPPED`: that is set on shutdown.
 *
 * @public
 */
export function derivePlatformStatus(
  summary: IUnitSummary,
  pendingWork: number,
  busyThreshold: number,
): TPlatformStatus {
  if (summary.initializing > 0) return 'INITIALIZING';
  if (summary.failed > 0 || summary.degraded > 0 || summary.waiting > 0) return 'DEGRADED';
  if (summary.busy > 0 || pendingWork > busyThreshold) return 'BUSY';
  return 'IDLE';
}
