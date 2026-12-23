/**
 * @fileoverview
 * @summary The errors of the kernel: an unknown unit, a refused destroy, and a wrong use of the unit context.
 * @author MathAid
 */

/**
 * @summary The kernel has no unit with this id.
 * @description `kernel.unit(id)` throws it for an id that no definition declares. It extends `Error`, so code that catches an `Error` still works.
 * @example
 * Example 1
 * ```ts
 * kernel.unit('nothing'); // throws UnknownUnitError
 * ```
 * @example
 * Example 2: Telling it apart
 * ```ts
 * catch (error) { if (error instanceof UnknownUnitError) showSetupHelp(); }
 * ```
 * @public
 */
export class UnknownUnitError extends Error {
  /**
   * @summary The name of the error class: `'UnknownUnitError'`.
   */
  override readonly name = 'UnknownUnitError';

  /**
   * @summary Creates the error.
   * @param {string} message What went wrong, and what the caller can do.
   */
  constructor(message: string) {
    super(message);
  }
}

/**
 * @summary Code other than the platform tried to destroy a centralized subsystem.
 * @description Only the platform destroys a centralized subsystem (ARCHITECTURE §2). It extends `Error`, so code that catches an `Error` still works.
 * @example
 * Example 1
 * ```ts
 * kernel.unit('queue').destroy(); // throws CentralizedDestroyError
 * ```
 * @example
 * Example 2: Telling it apart
 * ```ts
 * catch (error) { if (error instanceof CentralizedDestroyError) return; }
 * ```
 * @public
 */
export class CentralizedDestroyError extends Error {
  /**
   * @summary The name of the error class: `'CentralizedDestroyError'`.
   */
  override readonly name = 'CentralizedDestroyError';

  /**
   * @summary Creates the error.
   * @param {string} message What went wrong, and what the caller can do.
   */
  constructor(message: string) {
    super(message);
  }
}

/**
 * @summary A unit used its context in a way that its definition does not allow.
 * @description A unit asked for a dependency that it did not declare, for a sibling when it is not a feature or for a sibling that does not exist, or for a processor that it does not have. It extends `Error`, so code that catches an `Error` still works.
 * @example
 * Example 1
 * ```ts
 * ctx.dependency('storage'); // throws UnitContextError when storage is not in requires
 * ```
 * @example
 * Example 2: Telling it apart
 * ```ts
 * catch (error) { if (error instanceof UnitContextError) ctx.report(error); }
 * ```
 * @public
 */
export class UnitContextError extends Error {
  /**
   * @summary The name of the error class: `'UnitContextError'`.
   */
  override readonly name = 'UnitContextError';

  /**
   * @summary Creates the error.
   * @param {string} message What went wrong, and what the caller can do.
   */
  constructor(message: string) {
    super(message);
  }
}
