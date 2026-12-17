/**
 * @fileoverview
 * @summary The errors of `@webkrnl/settings`.
 * @author MathAid
 */

/**
 * @summary Thrown for a setting that does not exist, or a value or default that fails the check of its setting.
 * @description It extends `RangeError`, so code that catches a `RangeError` still works.
 * @example
 * Example 1: An unknown setting
 * ```ts
 * await commands.set('fontSize', 14); // throws SettingValueError when 'fontSize' is not defined
 * ```
 * @example
 * Example 2: A value that fails the check
 * ```ts
 * await commands.set('density', 'huge'); // throws SettingValueError
 * ```
 * @public
 */
export class SettingValueError extends RangeError {
  /**
   * @summary The name of the error class: `'SettingValueError'`.
   */
  override readonly name = 'SettingValueError';
}
