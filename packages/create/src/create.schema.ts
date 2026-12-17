/**
 * @fileoverview
 * @summary The run-time checks of `@webkrnl/create`.
 * @author MathAid
 */

import { TEMPLATES } from './create.const.ts';
import type { TTemplate } from './create.types.ts';

/**
 * @summary Tells whether a value is the name of a template ({@linkcode TTemplate}).
 * @description Use it to check a value that comes from outside the program,
 * for example from the command line.
 * @example
 * Example 1: A valid value
 * ```ts
 * isTemplate('vue'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isTemplate('react'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TTemplate}.
 * @public
 */
export function isTemplate(value: unknown): value is TTemplate {
  return (TEMPLATES as readonly unknown[]).includes(value);
}
