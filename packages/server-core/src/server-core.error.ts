/**
 * @fileoverview
 * @summary The errors of `@webkrnl/server-core`.
 * @author MathAid
 */

/**
 * @summary An option of {@linkcode createServerCore} is not valid.
 * @description
 * For example, `authenticate` is not a function, a time is not a positive
 * number, or a path does not start with `/`. It extends `Error`, so code
 * that catches an `Error` still works.
 * @example
 * Example 1
 * ```ts
 * createServerCore({ authenticate: undefined as never }); // throws ServerCoreOptionsError
 * ```
 * @example
 * Example 2: Telling it apart
 * ```ts
 * catch (error) { if (error instanceof ServerCoreOptionsError) console.error(error.option); }
 * ```
 * @public
 */
export class ServerCoreOptionsError extends Error {
  /**
   * @summary The name of the error class: `'ServerCoreOptionsError'`.
   */
  override readonly name = 'ServerCoreOptionsError';
  /**
   * @summary The name of the option that is not valid.
   */
  readonly option: string;

  /**
   * @summary Creates the error.
   * @param {string} option The name of the option.
   * @param {string} reason What is wrong.
   */
  constructor(option: string, reason: string) {
    super(`The option ${option} of the server core is not valid: ${reason}`);
    this.option = option;
  }
}
