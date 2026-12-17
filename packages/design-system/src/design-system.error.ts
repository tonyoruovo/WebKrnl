/**
 * @fileoverview
 * @summary The errors of `@webkrnl/design-system`.
 * @author MathAid
 */

/**
 * @summary A token name, a token value or a color is not valid, or a token is not in the set.
 * @description It extends `RangeError`, so code that catches a `RangeError` still works.
 * @example
 * Example 1: An unknown token
 * ```ts
 * commands.token('color.brand'); // throws DesignTokenError when the set has no such token
 * ```
 * @public
 */
export class DesignTokenError extends RangeError {
  /**
   * @summary The name of the error class: `'DesignTokenError'`.
   */
  override readonly name = 'DesignTokenError';
}

/**
 * @summary A value is not allowed for an appearance preference.
 * @description It extends `RangeError`, so code that catches a `RangeError` still works.
 * @example
 * Example 1: A color scheme that does not exist
 * ```ts
 * await commands.setAppearance({ colorScheme: 'sepia' }); // throws AppearanceValueError
 * ```
 * @public
 */
export class AppearanceValueError extends RangeError {
  /**
   * @summary The name of the error class: `'AppearanceValueError'`.
   */
  override readonly name = 'AppearanceValueError';
}

/**
 * @summary A command that needs the running subsystem was called while it does not run.
 * @example
 * Example 1: After the kernel stopped
 * ```ts
 * await kernel.stop(); await commands.setAppearance({}); // throws DesignSystemNotRunningError
 * ```
 * @public
 */
export class DesignSystemNotRunningError extends Error {
  /**
   * @summary The name of the error class: `'DesignSystemNotRunningError'`.
   */
  override readonly name = 'DesignSystemNotRunningError';

  /**
   * @summary Creates the error.
   */
  constructor() {
    super('The Design System does not run.');
  }
}
