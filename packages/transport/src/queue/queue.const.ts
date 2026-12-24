/**
 * @fileoverview
 * @summary The constants of `@webkrnl/transport`.
 * @author MathAid
 */

import { namedValues } from '@webkrnl/core';
import type { TImportance, TTaskPriority } from '@webkrnl/core';

/** @summary Priority tiers, highest first. @internal */
export const TIERS: readonly TImportance[] = Object.freeze(['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']);

/** @summary Scheduler priority per tier (CRITICAL never goes through the scheduler). @internal */
export const TASK_PRIORITY: Readonly<Record<TImportance, TTaskPriority>> = Object.freeze({
  CRITICAL: 'user-blocking',
  HIGH: 'user-blocking',
  MEDIUM: 'user-visible',
  LOW: 'background',
});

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

/**
 * @summary The values of `SETTLE_OUTCOMES`, by name (C-06).
 * @description Code reads a value by its name, for example `SETTLE_OUTCOME.COMPLETED`,
 * in place of the string. The object is frozen.
 * @constant
 * @internal
 */
export const SETTLE_OUTCOME = namedValues(SETTLE_OUTCOMES);

/**
 * @summary The id of the Auth subsystem (`@webkrnl/security`).
 * @description `@webkrnl/transport` does not depend on `@webkrnl/security`, so it keeps its own copy.
 * It must equal `AUTH_ID` of `@webkrnl/security`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const AUTH_ID = 'security/auth';

/**
 * @summary The id of the Global State subsystem (`@webkrnl/state`).
 * @description `@webkrnl/transport` does not depend on `@webkrnl/state`, so it keeps its own copy.
 * It must equal `DEVICE_ID` of `@webkrnl/state`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const DEVICE_ID = 'state/device';

/**
 * @summary The id of the Storage subsystem (`@webkrnl/state`).
 * @description `@webkrnl/transport` does not depend on `@webkrnl/state`, so it keeps its own copy.
 * It must equal `STORAGE_ID` of `@webkrnl/state`. A test in `@webkrnl/platform` checks this.
 * @constant
 * @internal
 */
export const STORAGE_ID = 'state/storage';

/**
 * @summary The default number of retries of a packet whose target does not run.
 * @constant
 * @internal
 */
export const DEFAULT_RETRIES = 3;

/**
 * @summary The default wait before the first retry of a packet, in milliseconds.
 * @constant
 * @internal
 */
export const DEFAULT_RETRY_BASE_MS = 100;

/**
 * @summary The default backoff formula of the retries of a packet.
 * @constant
 * @internal
 */
export const DEFAULT_RETRY_STRATEGY = 'exponential-jitter' as const;
