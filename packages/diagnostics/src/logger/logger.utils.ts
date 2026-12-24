/**
 * @fileoverview
 * @summary The constructors of `@webkrnl/diagnostics`.
 * @author MathAid
 */

import { EMPTY_TRAIL } from '@webkrnl/core';

import { assertLogEntry, assertTraceRecord } from './logger.schema';
import type { ILogEntry, ITraceRecord } from './logger.types';

/**
 * @summary Creates an {@linkcode ILogEntry} and checks it.
 * @description The Logger writes its entries to Storage and exports them. The keys that are not given get their defaults (`componentId` null, `traceId` null, `context` null). The result is a new object.
 * @example
 * Example 1: A value with its defaults
 * ```ts
 * createLogEntry({ id: 'e1', level: 'WARN', message: 'Quota low', subsystemId: 'storage', timestamp: 1, sessionId: 's1' });
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * createLogEntry({ id: 'e1', level: 'LOUD', message: '', subsystemId: 'x', timestamp: 1, sessionId: 's1' } as never); // throws ValidationError
 * ```
 * @param {Omit<ILogEntry, 'componentId' | 'traceId' | 'context'> & Partial<Pick<ILogEntry, 'componentId' | 'traceId' | 'context'>>} fields The keys of the value.
 * @returns {ILogEntry} The new value.
 * @throws {ValidationError} When a key has a wrong type or value.
 * @public
 */
export function createLogEntry(
  fields: Omit<ILogEntry, 'componentId' | 'traceId' | 'context'> &
    Partial<Pick<ILogEntry, 'componentId' | 'traceId' | 'context'>>,
): ILogEntry {
  const value = { componentId: null, traceId: null, context: null, ...fields };
  assertLogEntry(value);
  return value as ILogEntry;
}

/**
 * @summary Creates an {@linkcode ITraceRecord} and checks it.
 * @description The Logger keeps the trace of each packet and exports it. The keys that are not given get their defaults (`reason` null, `trail` EMPTY_TRAIL). The result is a new object.
 * @example
 * Example 1: A value with its defaults
 * ```ts
 * createTraceRecord({ kind: 'packet', messageId: 'm1', traceId: 't1', eventId: 'auth:changed', source: 'auth', outcome: 'delivered', timestamp: 1 });
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * createTraceRecord({ kind: 'packet', messageId: 'm1' } as never); // throws ValidationError
 * ```
 * @param {Omit<ITraceRecord, 'reason' | 'trail'> & Partial<Pick<ITraceRecord, 'reason' | 'trail'>>} fields The keys of the value.
 * @returns {ITraceRecord} The new value.
 * @throws {ValidationError} When a key has a wrong type or value.
 * @public
 */
export function createTraceRecord(
  fields: Omit<ITraceRecord, 'reason' | 'trail'> & Partial<Pick<ITraceRecord, 'reason' | 'trail'>>,
): ITraceRecord {
  const value = { reason: null, trail: EMPTY_TRAIL, ...fields };
  assertTraceRecord(value);
  return value as ITraceRecord;
}
