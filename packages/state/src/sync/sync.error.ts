/**
 * @fileoverview
 * @summary The errors of `@webkrnl/state`.
 * @author MathAid
 */

/**
 * @summary Thrown when a push needs the Network subsystem and it does not run.
 * @example
 * Example 1: A push without Network
 * ```ts
 * push: (change, { network }) => network.commands.request(...) // the getter throws SyncNetworkUnavailableError
 * ```
 * @public
 */
export class SyncNetworkUnavailableError extends Error {
  /**
   * @summary The name of the error class: `'SyncNetworkUnavailableError'`.
   */
  override readonly name = 'SyncNetworkUnavailableError';

  /**
   * @summary Creates the error.
   */
  constructor() {
    super('[sync] The Network does not run.');
  }
}
