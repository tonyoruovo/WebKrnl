/**
 * @fileoverview
 * @summary The errors of `@webkrnl/platform`.
 * @author MathAid
 */

/**
 * @summary Thrown by `createPlatform` when a unit of the app has the id of a WebKrnl subsystem.
 * @description It extends `RangeError`, so code that catches a `RangeError` still works.
 * @example
 * Example 1: An app unit called `storage`
 * ```ts
 * createPlatform({ units: [defineSubsystem({ id: 'storage', ... })] }); // throws PlatformUnitIdError
 * ```
 * @public
 */
export class PlatformUnitIdError extends RangeError {
  /**
   * @summary The name of the error class: `'PlatformUnitIdError'`.
   */
  override readonly name = 'PlatformUnitIdError';

  /**
   * @summary Creates the error for one unit id.
   * @param {string} unitId The id of the unit.
   */
  constructor(unitId: string) {
    super(`The unit "${unitId}" has the id of a WebKrnl subsystem.`);
  }
}
