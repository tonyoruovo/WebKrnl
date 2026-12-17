/**
 * @fileoverview
 * @summary The run-time checks of `@webkrnl/storage`.
 * @author MathAid
 */
import { isOneOf } from '@webkrnl/core';

import { OPFS_EXECUTION_CONTEXTS } from './opfs.const';
import type { TOPFSExecutionContext } from './opfs.types';

/**
 * @summary Tells whether a value is an opfs execution context ({@linkcode TOPFSExecutionContext}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isOPFSExecutionContext('worker'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isOPFSExecutionContext('WORKER'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TOPFSExecutionContext}.
 * @public
 */
export function isOPFSExecutionContext(value: unknown): value is TOPFSExecutionContext {
  return isOneOf(OPFS_EXECUTION_CONTEXTS, value);
}
