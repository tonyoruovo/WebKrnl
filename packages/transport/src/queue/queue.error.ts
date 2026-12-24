/**
 * @fileoverview
 * @summary The errors of `@webkrnl/transport`.
 * @author MathAid
 */

import type { TRejectionReason } from './queue.types';

/**
 * @summary Thrown when the Queue refuses a packet.
 *
 * @example
 * Example 1: Backing off while the platform is busy
 * ```ts
 * try {
 *   await ctx.port.send({ eventId: 'analytics:batch', payload, importance: 'LOW' });
 * } catch (error) {
 *   if (error instanceof QueueRejectedError && error.reason === 'admission') retryLater();
 * }
 * ```
 *
 * @example
 * Example 2: The message
 * ```ts
 * new QueueRejectedError('overflow', 'm-1').message; // 'Packet m-1 refused by the IQueue: overflow.'
 * ```
 *
 * @public
 */
export class QueueRejectedError extends Error {
  /**
   * @summary The name of the error class: `'QueueRejectedError'`.
   */
  override readonly name = 'QueueRejectedError';

  /**
   * @summary Creates the error for one refused packet.
   * @param {TRejectionReason} reason The reason.
   * @param {string} messageId The id of the refused packet.
   */
  constructor(
    /**
     * @summary Why the Queue refused the packet.
     */
    readonly reason: TRejectionReason,
    /**
     * @summary The id of the refused packet.
     */
    readonly messageId: string,
  ) {
    super(`Packet ${messageId} refused by the Queue: ${reason}.`);
  }
}
