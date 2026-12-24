/**
 * @fileoverview
 * @summary The run-time checks of `@webkrnl/diagnostics`.
 * @author MathAid
 */
import { isOneOf, ValidationError, isFingerprintTrail, isLogLevel, isPOJO } from '@webkrnl/core';

import { EXPORT_FORMATS, TRACE_KINDS } from './logger.const';
import type { TExportFormat, TTraceKind, ILogEntry, ITraceRecord } from './logger.types';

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

/**
 * @summary Tells whether a value is an {@linkcode ILogEntry}.
 * @description The Logger writes its entries to Storage and exports them. Check a value that comes from outside the program before you use it.
 * @example
 * Example 1: A valid value
 * ```ts
 * isLogEntry(createLogEntry({ id: 'e1', level: 'WARN', message: 'Quota low', subsystemId: 'storage', timestamp: 1, sessionId: 's1' })); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isLogEntry({ id: 'e1', level: 'LOUD', message: '', subsystemId: 'x', timestamp: 1, sessionId: 's1' }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode ILogEntry}.
 * @public
 */
export function isLogEntry(value: unknown): value is ILogEntry {
  return (
    isPOJO(value) &&
    typeof value.id === 'string' &&
    value.id.length > 0 &&
    isLogLevel(value.level) &&
    typeof value.message === 'string' &&
    typeof value.subsystemId === 'string' &&
    value.subsystemId.length > 0 &&
    (value.componentId === null || typeof value.componentId === 'string') &&
    typeof value.timestamp === 'number' &&
    Number.isFinite(value.timestamp) &&
    value.timestamp >= 0 &&
    typeof value.sessionId === 'string' &&
    value.sessionId.length > 0 &&
    (value.traceId === null || typeof value.traceId === 'string') &&
    (value.context === null || isPOJO(value.context))
  );
}

/**
 * @summary Throws when a value is not an {@linkcode ILogEntry}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertLogEntry(value); // value is now typed as ILogEntry
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertLogEntry({ id: 'e1', level: 'LOUD', message: '', subsystemId: 'x', timestamp: 1, sessionId: 's1' }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode ILogEntry}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode ILogEntry}.
 * @public
 */
export function assertLogEntry(value: unknown): asserts value is ILogEntry {
  if (!isLogEntry(value)) throw new ValidationError('ILogEntry');
}

/**
 * @summary Tells whether a value is an {@linkcode ITraceRecord}.
 * @description The Logger keeps the trace of each packet and exports it. Check a value that comes from outside the program before you use it.
 * @example
 * Example 1: A valid value
 * ```ts
 * isTraceRecord(createTraceRecord({ kind: 'packet', messageId: 'm1', traceId: 't1', eventId: 'auth:changed', source: 'auth', outcome: 'delivered', timestamp: 1 })); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isTraceRecord({ kind: 'packet', messageId: 'm1' }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode ITraceRecord}.
 * @public
 */
export function isTraceRecord(value: unknown): value is ITraceRecord {
  return (
    isPOJO(value) &&
    isTraceKind(value.kind) &&
    typeof value.messageId === 'string' &&
    value.messageId.length > 0 &&
    typeof value.traceId === 'string' &&
    value.traceId.length > 0 &&
    typeof value.eventId === 'string' &&
    value.eventId.length > 0 &&
    typeof value.source === 'string' &&
    value.source.length > 0 &&
    typeof value.outcome === 'string' &&
    value.outcome.length > 0 &&
    (value.reason === null || typeof value.reason === 'string') &&
    isFingerprintTrail(value.trail) &&
    typeof value.timestamp === 'number' &&
    Number.isFinite(value.timestamp) &&
    value.timestamp >= 0
  );
}

/**
 * @summary Throws when a value is not an {@linkcode ITraceRecord}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertTraceRecord(value); // value is now typed as ITraceRecord
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertTraceRecord({ kind: 'packet', messageId: 'm1' }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode ITraceRecord}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode ITraceRecord}.
 * @public
 */
export function assertTraceRecord(value: unknown): asserts value is ITraceRecord {
  if (!isTraceRecord(value)) throw new ValidationError('ITraceRecord');
}
