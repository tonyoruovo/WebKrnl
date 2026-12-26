/**
 * @fileoverview
 * @summary The errors of the conformance suites.
 * @author MathAid
 */

/**
 * @summary A rule found that the unit or the kernel does not do what the rule says.
 * @description The `run` function of a rule throws it, and the suite records the rule as `fail` with the message as the detail. Any other error also fails the rule.
 * @example
 * Example 1: In a rule of your own
 * ```ts
 * if (status !== 'READY') throw new RuleFailedError(`The status is ${status}, not READY.`);
 * ```
 * @example
 * Example 2: Telling it apart
 * ```ts
 * catch (error) { if (error instanceof RuleFailedError) console.log(error.message); }
 * ```
 * @public
 */
export class RuleFailedError extends Error {
  /**
   * @summary The name of the error class: `'RuleFailedError'`.
   */
  override readonly name = 'RuleFailedError';

  /**
   * @summary Creates the error.
   * @param {string} message What the rule expected, and what it found.
   */
  constructor(message: string) {
    super(message);
  }
}

/**
 * @summary A rule cannot run with the options that the caller gave, or in this runtime.
 * @description The `run` function of a rule throws it, and the suite records the rule as `skip` with the message as the detail.
 * @example
 * Example 1: A rule that needs an option
 * ```ts
 * if (!options.seed) throw new RuleSkippedError('Give `seed` to run this rule.');
 * ```
 * @example
 * Example 2: A rule that needs a browser
 * ```ts
 * if (typeof Worker === 'undefined') throw new RuleSkippedError('This runtime has no Worker.');
 * ```
 * @public
 */
export class RuleSkippedError extends Error {
  /**
   * @summary The name of the error class: `'RuleSkippedError'`.
   */
  override readonly name = 'RuleSkippedError';

  /**
   * @summary Creates the error.
   * @param {string} message Why the rule did not run, and what the caller can do.
   */
  constructor(message: string) {
    super(message);
  }
}
