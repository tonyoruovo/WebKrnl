/**
 * @fileoverview
 * @summary The errors of `@webkrnl/react`.
 * @author MathAid
 */

/**
 * @summary Thrown by a hook when no `WebKrnlProvider` is above the component.
 * @description `usePlatform`, `useUnit` and `useT` read the platform from the
 * context of `WebKrnlProvider`. `useUnit` and `useT` also take the platform as
 * an argument, and then do not need the provider.
 * @example
 * Example 1: A component outside the provider
 * ```ts
 * usePlatform(); // throws WebKrnlNotInstalledError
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
    super('No WebKrnl platform: put the component inside <WebKrnlProvider platform={platform}>.');
  }
}
