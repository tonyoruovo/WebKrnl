/**
 * @summary Thrown when a packet's payload is read a second time.
 *
 * @description
 * A payload is read once per delivery (amendment A7). The message names the
 * packet's `messageId`.
 *
 * @example
 * Example 1: Reading twice
 * ```ts
 * packet.take();
 * packet.take(); // throws PayloadConsumedError
 * ```
 *
 * @example
 * Example 2: Forwarding after reading
 * ```ts
 * packet.take();
 * packet.forward(); // throws PayloadConsumedError: forwarding is the read
 * ```
 *
 * @public
 */
export class PayloadConsumedError extends Error {
  /**
   * @summary The name of the error class: `'PayloadConsumedError'`.
   */
  override readonly name = 'PayloadConsumedError';

  /**
   * @summary Creates the error for one packet.
   * @param {string} messageId The id of the packet.
   */
  constructor(messageId: string) {
    super(
      `Packet ${messageId}: the payload was already taken. A payload is read once per delivery.`,
    );
  }
}

/**
 * @summary Thrown when a packet's time to live has passed before delivery.
 *
 * @example
 * Example 1: A request that must be answered quickly
 * ```ts
 * await ctx.port.request({ eventId: 'ui:hint', payload: null, target: 'hints', ttl: 200 });
 * // rejects with PacketExpiredError if it could not be delivered within 200 ms
 * ```
 *
 * @example
 * Example 2: Ignoring stale packets
 * ```ts
 * catch (error) { if (!(error instanceof PacketExpiredError)) throw error; }
 * ```
 *
 * @public
 */
export class PacketExpiredError extends Error {
  /**
   * @summary The name of the error class: `'PacketExpiredError'`.
   */
  override readonly name = 'PacketExpiredError';
}

/**
 * @summary A correlation id is already waiting for its reply.
 * @description The registry of pending requests holds each correlation id one time. It extends `Error`, so code that catches an `Error` still works.
 * @example
 * Example 1
 * ```ts
 * registry.register(id, callbacks); registry.register(id, callbacks); // throws DuplicateCorrelationError
 * ```
 * @example
 * Example 2: Telling it apart
 * ```ts
 * catch (error) { if (error instanceof DuplicateCorrelationError) useANewId(); }
 * ```
 * @public
 */
export class DuplicateCorrelationError extends Error {
  /**
   * @summary The name of the error class: `'DuplicateCorrelationError'`.
   */
  override readonly name = 'DuplicateCorrelationError';

  /**
   * @summary Creates the error.
   * @param {string} message What went wrong, and what the caller can do.
   */
  constructor(message: string) {
    super(message);
  }
}
