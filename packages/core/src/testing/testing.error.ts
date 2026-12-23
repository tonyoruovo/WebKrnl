/**
 * @fileoverview
 * @summary The errors of the test helpers.
 * @author MathAid
 */

/**
 * @summary A test helper was used while its unit does not run.
 * @description Start the test platform before you call the controls of the test Auth unit. It extends `Error`, so code that catches an `Error` still works.
 * @example
 * Example 1
 * ```ts
 * createTestAuth().controls.signIn('u1'); // throws TestUnitNotRunningError before start
 * ```
 * @example
 * Example 2: Telling it apart
 * ```ts
 * catch (error) { if (error instanceof TestUnitNotRunningError) await platform.start(); }
 * ```
 * @public
 */
export class TestUnitNotRunningError extends Error {
  /**
   * @summary The name of the error class: `'TestUnitNotRunningError'`.
   */
  override readonly name = 'TestUnitNotRunningError';

  /**
   * @summary Creates the error.
   * @param {string} message What went wrong, and what the caller can do.
   */
  constructor(message: string) {
    super(message);
  }
}
