/**
 * @fileoverview
 * @summary The errors of `@webkrnl/security`.
 * @author MathAid
 */

/**
 * @summary Too many logins failed, so login is locked for a while.
 * @example
 * Showing the wait
 * ```ts
 * catch (error) { if (error instanceof AuthLockedError) showWait(error.until); }
 * ```
 * @public
 */
export class AuthLockedError extends Error {
  /**
   * @summary The name of the error: `AuthLockedError`.
   */
  override readonly name = 'AuthLockedError';

  /**
   * @summary Makes the error.
   * @param {number} until When login is allowed again, in Unix milliseconds.
   */
  constructor(
    /**
     * @summary When login is allowed again, in Unix milliseconds.
     */
    readonly until: number,
  ) {
    super('[auth] Too many failed logins. Try again later.');
  }
}

/**
 * @summary Thrown by `elevate` when no user is signed in.
 * @example
 * Example 1: Before sign-in
 * ```ts
 * await commands.elevate(['orders:refund'], 60_000, 'Refund'); // throws AuthNotSignedInError
 * ```
 * @public
 */
export class AuthNotSignedInError extends Error {
  /**
   * @summary The name of the error class: `'AuthNotSignedInError'`.
   */
  override readonly name = 'AuthNotSignedInError';

  /**
   * @summary Creates the error.
   */
  constructor() {
    super('[auth] No user is signed in.');
  }
}

/**
 * @summary Thrown by `elevate` when the app gave no `elevate` handler.
 * @example
 * Example 1: Handlers without elevate
 * ```ts
 * createAuth({ handlers: { login, refresh } }); // commands.elevate(...) throws AuthElevationUnavailableError
 * ```
 * @public
 */
export class AuthElevationUnavailableError extends Error {
  /**
   * @summary The name of the error class: `'AuthElevationUnavailableError'`.
   */
  override readonly name = 'AuthElevationUnavailableError';

  /**
   * @summary Creates the error.
   */
  constructor() {
    super('[auth] The app gave no elevate handler.');
  }
}
