/**
 * @fileoverview
 * @summary The errors of `@webkrnl/server-deno`.
 * @author MathAid
 */

/**
 * @summary The handler runs outside Deno.
 * @description The socket needs `Deno.upgradeWebSocket`. It extends `Error`,
 * so code that catches an `Error` still works.
 * @example
 * Example 1
 * ```ts
 * await createDenoHandler(core)(upgradeRequest); // throws DenoRuntimeError in Node
 * ```
 * @example
 * Example 2: Telling it apart
 * ```ts
 * catch (error) { if (error instanceof DenoRuntimeError) useTheNodeBinding(); }
 * ```
 * @public
 */
export class DenoRuntimeError extends Error {
  /**
   * @summary The name of the error class: `'DenoRuntimeError'`.
   */
  override readonly name = 'DenoRuntimeError';

  /**
   * @summary Creates the error.
   */
  constructor() {
    super('Deno.upgradeWebSocket does not exist: run @webkrnl/server-deno on Deno.');
  }
}
