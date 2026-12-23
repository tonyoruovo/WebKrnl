/**
 * @fileoverview
 * @module @webkrnl/queue
 * @summary The public API of `@webkrnl/queue`.
 * @description
 * Re-exports the Queue ({@linkcode createQueue}), its id, its rejection
 * error, and the types of its options, records and control interface.
 *
 * ```text
 *   @webkrnl/queue
 *   +-- createQueue          { subsystem, router }
 *   |   subsystem: id 'queue', centralized, Tab scope
 *   |   router:    the kernel's `router` option; every packet goes through it
 *   +-- QueueRejectedError   scope | admission | overflow | stopped
 *   +-- types                IQueueOptions, IQueueControl, IQueueData, ISettledPacket, IDeadLetter,
 *                            IAdmissionControl, TFanOut, TRejectionReason
 *   ```
 *
 * @example
 * Wiring the three centralized subsystems
 * ```ts
 * import { Kernel } from '@webkrnl/core';
 * import { createGlobalState } from '@webkrnl/global-state';
 * import { createNotificationCenter } from '@webkrnl/notification';
 * import { createQueue } from '@webkrnl/queue';
 *
 * const notification = createNotificationCenter();
 * const queue = createQueue({ fanOut: notification.fanOut });
 * const kernel = new Kernel(
 *   [createGlobalState(), queue.subsystem, notification.subsystem, ...subsystems],
 *   { router: queue.router },
 * );
 * ```
 *
 * @example
 * Watching dead letters
 * ```ts
 * import type { IQueueControl } from '@webkrnl/queue';
 *
 * const { views } = kernel.unit<IQueueControl>('queue').control!;
 * views.deadLetters.subscribe(() => console.warn(views.deadLetters.getSnapshot()));
 * ```
 *
 * @author MathAid
 */

export { DEAD_LETTER_COLLECTION, QUEUE_ID } from './queue.const';
export { QueueRejectedError } from './queue.error';
export { createQueue } from './queue';
export type {
  IAdmissionControl,
  ICollectionSource,
  IDeadLetter,
  TFanOut,
  IFanOutOptions,
  IQueue,
  IQueueControl,
  IQueueData,
  IQueueOptions,
  TRejectionReason,
  ISettledPacket,
  IStoredCollection,
  TDeadLetterReason,
  TSettleOutcome,
} from './queue.types';
export {
  isRejectionReason,
  isDeadLetterReason,
  isSettleOutcome,
  isDeadLetter,
  assertDeadLetter,
} from './queue.schema';
export { createDeadLetter } from './queue.utils';
