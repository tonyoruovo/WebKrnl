/**
 * @fileoverview
 * @summary The constants of `@webkrnl/queue`.
 * @author MathAid
 */

import type { TImportance, TTaskPriority } from '@webkrnl/core';

/** @summary Priority tiers, highest first. @internal */
export const TIERS: readonly TImportance[] = ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW'];

/** @summary Scheduler priority per tier (CRITICAL never goes through the scheduler). @internal */
export const TASK_PRIORITY: Readonly<Record<TImportance, TTaskPriority>> = {
  CRITICAL: 'user-blocking',
  HIGH: 'user-blocking',
  MEDIUM: 'user-visible',
  LOW: 'background',
};

/**
 * @summary The id the Queue registers under.
 * @constant {'queue'}
 * @public
 */
export const QUEUE_ID = 'queue';

/**
 * @summary The name of the Storage collection that keeps the dead letters.
 * @public
 */
export const DEAD_LETTER_COLLECTION = 'queue.dead-letters';
