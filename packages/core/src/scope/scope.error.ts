import type { IWireIssue } from './scope.types';

/**
 * @summary Thrown when a packet breaks the send rule.
 *
 * @description
 * Raised by {@linkcode assertSendAllowed} when a broadcast claims a scope
 * other than its sender's, for example a `page` subsystem trying to
 * broadcast to the whole site.
 *
 * @example
 * Example 1: A page subsystem broadcasting globally
 * ```ts
 * assertSendAllowed({ sender: 'ui', senderScope: 'page', packetScope: 'global', target: null });
 * // throws ScopeViolationError
 * ```
 *
 * @example
 * Example 2: Telling it apart from other errors
 * ```ts
 * if (error instanceof ScopeViolationError) report('Packet blocked by the send rule');
 * ```
 *
 * @public
 */
export class ScopeViolationError extends Error {
  /**
   * @summary The name of the error class: `'ScopeViolationError'`.
   */
  override readonly name = 'ScopeViolationError';
}

/**
 * @summary Thrown when data is not a valid wire envelope.
 *
 * @description
 * `issues` lists the schema violations (empty for invalid JSON or an
 * unsupported version).
 *
 * @example
 * Example 1: Reporting what was wrong
 * ```ts
 * catch (error) {
 *   if (error instanceof WireProtocolError) for (const issue of error.issues) console.warn(issue.path, issue.message);
 * }
 * ```
 *
 * @example
 * Example 2: An unsupported version
 * ```ts
 * decodeWire('{"v":2}'); // throws WireProtocolError: Unsupported wire protocol version: 2.
 * ```
 *
 * @public
 */
export class WireProtocolError extends Error {
  /**
   * @summary The name of the error class: `'WireProtocolError'`.
   */
  override readonly name = 'WireProtocolError';

  /**
   * @summary Creates the error for one refused envelope.
   * @param {string} message What went wrong.
   * @param {readonly WireIssue[]} [issues] The schema violations, if any.
   */
  constructor(
    message: string,
    /**
     * @summary The schema violations, if any.
     * @description The list is empty when the input is not JSON or has the wrong version.
     */
    readonly issues: readonly IWireIssue[] = [],
  ) {
    super(message);
  }
}
