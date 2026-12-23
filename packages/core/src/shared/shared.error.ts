/**
 * @fileoverview
 * @summary The errors of `@webkrnl/core` that every package uses: a value that is not of the expected type.
 * @author MathAid
 */

/**
 * @summary Thrown by an `assertX` function when a value is not a valid `X`.
 * @description
 * Each package has validators for the data that crosses a port, the wire or
 * storage (`isX` returns a boolean, `assertX` throws this error). The message
 * names the type, and `typeName` holds it for code. It extends `TypeError`, so
 * code that catches a `TypeError` still works.
 * @example
 * Example 1: An envelope read from a socket
 * ```ts
 * assertPacketEnvelope(JSON.parse(raw)); // throws ValidationError for a damaged frame
 * ```
 * @example
 * Example 2: Reading the type name
 * ```ts
 * try { assertFingerprint({}); } catch (error) { (error as ValidationError).typeName; } // 'IFingerprint'
 * ```
 * @public
 */
export class ValidationError extends TypeError {
  /**
   * @summary The name of the error class: `'ValidationError'`.
   */
  override readonly name = 'ValidationError';
  /**
   * @summary The name of the expected type, for example `IPacketEnvelope`.
   */
  readonly typeName: string;

  /**
   * @summary Creates the error for one type.
   * @param {string} typeName The name of the expected type.
   * @param {string} [detail] What is wrong, when the validator knows it.
   */
  constructor(typeName: string, detail?: string) {
    super(
      `The value is not a valid ${typeName}.${detail ? ` ${detail}` : ''} Check the value before you use it.`,
    );
    this.typeName = typeName;
  }
}
