/**
 * @fileoverview
 * @summary The errors of the socket processor.
 * @author MathAid
 */

/**
 * @summary Thrown when the socket processor gets a request with an operation that it does not know.
 * @example
 * Example 1: A typo in an operation
 * ```ts
 * await host.call({ op: 'sned' }); // throws SocketOperationError
 * ```
 * @public
 */
export class SocketOperationError extends Error {
  /**
   * @summary The name of the error class: `'SocketOperationError'`.
   */
  override readonly name = 'SocketOperationError';

  /**
   * @summary Creates the error for one operation.
   * @param {string} op The operation.
   */
  constructor(op: string) {
    super(`Unknown Realtime operation "${op}".`);
  }
}
