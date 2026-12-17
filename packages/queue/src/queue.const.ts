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

/**
 * @summary Every rejection reason.
 * @description The values of {@linkcode TRejectionReason}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isRejectionReason} to test a value.
 * @constant
 * @internal
 */
export const REJECTION_REASONS = Object.freeze([
  'scope',
  'admission',
  'overflow',
  'stopped',
] as const);

/**
 * @summary Every dead letter reason.
 * @description The values of {@linkcode TDeadLetterReason}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isDeadLetterReason} to test a value.
 * @constant
 * @internal
 */
export const DEAD_LETTER_REASONS = Object.freeze(['undeliverable', 'expired'] as const);

/**
 * @summary Every settle outcome.
 * @description The values of {@linkcode TSettleOutcome}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isSettleOutcome} to test a value.
 * @constant
 * @internal
 */
export const SETTLE_OUTCOMES = Object.freeze([
  'completed',
  'failed',
  'dead-lettered',
  'rejected',
] as const);
