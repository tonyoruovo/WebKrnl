/**
 * @fileoverview
 * @summary The errors of `@webkrnl/vue`.
 * @author MathAid
 */

/**
 * @summary Thrown by a composable when the app did not install the WebKrnl plugin.
 * @example
 * Example 1: A component in an app without the plugin
 * ```ts
 * useUnit('security/auth'); // throws WebKrnlNotInstalledError until app.use(createWebKrnl(platform))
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
    super('No WebKrnl platform: call app.use(createWebKrnl(platform)).');
  }
}
