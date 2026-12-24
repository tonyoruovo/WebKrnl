/**
 * @fileoverview
 * @summary The errors of `@webkrnl/svelte`.
 * @author MathAid
 */

/**
 * @summary Thrown by `getPlatform` when no component above called `setPlatform`.
 * @description `getPlatform`, and `unitStore` and `translator` without a
 * platform, read the platform from the context that `setPlatform` sets. Svelte
 * allows this only while a component initializes.
 * @example
 * Example 1: A component of an app that did not call setPlatform
 * ```ts
 * getPlatform(); // throws WebKrnlNotInstalledError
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
    super('No WebKrnl platform: call setPlatform(platform) in the root component.');
  }
}
