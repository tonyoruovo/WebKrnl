/**
 * @fileoverview
 * @summary The errors of the Analytics subsystem.
 * @author MathAid
 */

/**
 * @summary Thrown by {@linkcode createAnalytics} for options that cannot work.
 * @description It extends `RangeError`, so code that catches a `RangeError` still works.
 * @example
 * Example 1: No endpoint and no send function
 * ```ts
 * createAnalytics({}); // throws AnalyticsOptionsError
 * ```
 * @example
 * Example 2: A sample rate outside 0 to 1
 * ```ts
 * createAnalytics({ endpoint: '/t', sampleRate: 2 }); // throws AnalyticsOptionsError
 * ```
 * @public
 */
export class AnalyticsOptionsError extends RangeError {
  /**
   * @summary The name of the error class: `'AnalyticsOptionsError'`.
   */
  override readonly name = 'AnalyticsOptionsError';
}

/**
 * @summary Thrown when the analytics endpoint answers with an error status.
 * @description The batch stays in the outbox, and Analytics sends it again later.
 * @example
 * Example 1: The message in the state
 * ```ts
 * views.state.getSnapshot().lastError; // 'The analytics endpoint answered 503.'
 * ```
 * @public
 */
export class AnalyticsSendError extends Error {
  /**
   * @summary The name of the error class: `'AnalyticsSendError'`.
   */
  override readonly name = 'AnalyticsSendError';

  /**
   * @summary The HTTP status of the answer, for example `503`.
   */
  readonly status: number;

  /**
   * @summary Creates the error for one HTTP status.
   * @param {number} status The HTTP status of the answer.
   */
  constructor(status: number) {
    super(`The analytics endpoint answered ${status}.`);
    this.status = status;
  }
}
