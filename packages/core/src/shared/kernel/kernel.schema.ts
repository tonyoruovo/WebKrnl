/**
 * @fileoverview
 * @summary The validators of the kernel: the kind of a subsystem.
 * @author MathAid
 */

import { isOneOf } from '../shared.schema';

import { SUBSYSTEM_KINDS } from './kernel.const';
import type { TSubsystemKind } from './kernel.types';

/**
 * @summary Tells whether a value is a kind of subsystem ({@linkcode TSubsystemKind}).
 * @example
 * Example 1: A kind
 * ```ts
 * isSubsystemKind('featurized'); // true
 * ```
 * @example
 * Example 2: Not a kind
 * ```ts
 * isSubsystemKind('feature'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TSubsystemKind}.
 * @public
 */
export function isSubsystemKind(value: unknown): value is TSubsystemKind {
  return isOneOf(SUBSYSTEM_KINDS, value);
}
