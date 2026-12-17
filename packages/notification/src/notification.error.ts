/**
 * @fileoverview
 * @summary The errors of `@webkrnl/notification`.
 * @author MathAid
 */

/**
 * @summary Thrown when a broadcast is refused: the source may not publish the event, or strict mode does not know it.
 *
 * @example
 * Example 1: An unauthorized publisher
 * ```ts
 * await ctx.port.send({ eventId: 'auth:login', payload }); // from 'ui': rejects with BroadcastRejectedError
 * ```
 *
 * @example
 * Example 2: Reading why
 * ```ts
 * catch (error) { if (error instanceof BroadcastRejectedError) console.warn(error.eventId, error.message); }
 * ```
 *
 * @public
 */
export class BroadcastRejectedError extends Error {
  /**
   * @summary The name of the error class: `'BroadcastRejectedError'`.
   */
  override readonly name = 'BroadcastRejectedError';

  /**
   * @summary Creates the error for one refused broadcast.
   * @param {string} eventId The refused event.
   * @param {string} reason The reason.
   */
  constructor(
    /**
     * @summary The id of the refused event.
     */
    readonly eventId: string,
    reason: string,
  ) {
    super(`Broadcast of "${eventId}" refused: ${reason}`);
  }
}
