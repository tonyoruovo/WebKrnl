/**
 * @fileoverview
 * @summary The validators of `@webkrnl/storage`.
 * @author MathAid
 */

/**
 * @summary Tells if a value is `null` or `undefined`.
 *
 * @example
 * Example 1: A missing segment
 * ```ts
 * isNil(segments.domain); // true when the domain is not set
 * ```
 *
 * @example
 * Example 2: A zero is not nil
 * ```ts
 * isNil(0); // false
 * ```
 *
 * @param {unknown} value Any value.
 * @returns {boolean} `true` for `null` and `undefined`.
 *
 * @public
 */
export function isNil(value: unknown): value is null | undefined {
  return value === null || value === undefined;
}
