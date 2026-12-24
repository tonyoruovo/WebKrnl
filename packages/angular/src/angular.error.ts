/**
 * @fileoverview
 * @summary The errors of `@webkrnl/angular`.
 * @author MathAid
 */

/**
 * @summary Thrown by `injectPlatform` when the application did not call `provideWebKrnl`.
 * @description `injectPlatform`, and `injectUnit` and `injectT` without a
 * platform, read the platform that `provideWebKrnl` provides.
 * @example
 * Example 1: An application without the providers
 * ```ts
 * injectPlatform(); // throws WebKrnlNotInstalledError
 * ```
 * @public
 */
export class WebKrnlNotInstalledError extends Error {
  /**
   * @summary The name of the error class: `'WebKrnlNotInstalledError'`.
   */
  override readonly name = 'WebKrnlNotInstalledError';

  /**
   * @summary Creates the error.
   */
  constructor() {
    super('No WebKrnl platform: add provideWebKrnl(platform) to the providers of the application.');
  }
}
