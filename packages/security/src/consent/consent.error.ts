/**
 * @fileoverview
 * @summary The errors of `@webkrnl/security`.
 * @author MathAid
 */

/**
 * @summary Thrown for a consent category that the configuration does not allow.
 * @description It extends `RangeError`, so code that catches a `RangeError` still works.
 * @example
 * Example 1: Categories without `necessary`
 * ```ts
 * createConsent({ categories: ['analytics'] }); // throws ConsentCategoryError
 * ```
 * @example
 * Example 2: A grant of an unknown category
 * ```ts
 * commands.grant('ads'); // throws ConsentCategoryError when 'ads' is not a category
 * ```
 * @public
 */
export class ConsentCategoryError extends RangeError {
  /**
   * @summary The name of the error class: `'ConsentCategoryError'`.
   */
  override readonly name = 'ConsentCategoryError';
}
