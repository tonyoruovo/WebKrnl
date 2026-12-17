/**
 * @fileoverview
 * @summary The errors of `@webkrnl/create`.
 * @author MathAid
 */

/**
 * @summary Thrown by {@linkcode scaffold} when it cannot make the app.
 * @description The reasons: the template is unknown, the name is not a valid package
 * name, the folder is not empty, or `local` is not a checkout of the monorepo.
 * @example
 * Example 1: A folder that is not empty
 * ```ts
 * await scaffold({ directory: 'src' }); // throws ScaffoldError
 * ```
 * @public
 */
export class ScaffoldError extends Error {
  /**
   * @summary The name of the error class: `'ScaffoldError'`.
   */
  override readonly name = 'ScaffoldError';
}

/**
 * @summary Thrown by {@linkcode parseArguments} for command-line arguments that it cannot use.
 * @description The CLI prints the message and the help text.
 * @example
 * Example 1: An unknown option
 * ```ts
 * parseArguments(['app', '--colour', 'red']); // throws CreateUsageError
 * ```
 * @public
 */
export class CreateUsageError extends Error {
  /**
   * @summary The name of the error class: `'CreateUsageError'`.
   */
  override readonly name = 'CreateUsageError';
}
