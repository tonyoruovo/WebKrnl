/**
 * @fileoverview
 * @summary The run-time checks of `@webkrnl/logger`.
 * @author MathAid
 */
import { isOneOf } from '@webkrnl/core';

import { EXPORT_FORMATS, TRACE_KINDS } from './logger.const';
import type { TExportFormat, TTraceKind } from './logger.types';

/**
 * @summary Tells whether a value is an export format ({@linkcode TExportFormat}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isExportFormat('json'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isExportFormat('JSON'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TExportFormat}.
 * @public
 */
export function isExportFormat(value: unknown): value is TExportFormat {
  return isOneOf(EXPORT_FORMATS, value);
}

/**
 * @summary Tells whether a value is a trace kind ({@linkcode TTraceKind}).
 * @description Use it to check a value that comes from outside the program,
 * for example from a configuration file or a message.
 * @example
 * Example 1: A valid value
 * ```ts
 * isTraceKind('packet'); // true
 * ```
 * @example
 * Example 2: An invalid value
 * ```ts
 * isTraceKind('PACKET'); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a {@linkcode TTraceKind}.
 * @public
 */
export function isTraceKind(value: unknown): value is TTraceKind {
  return isOneOf(TRACE_KINDS, value);
}
