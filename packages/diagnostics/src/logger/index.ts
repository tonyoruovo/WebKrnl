/**
 * @fileoverview
 * @module @webkrnl/diagnostics
 * @summary The public API of `@webkrnl/diagnostics`.
 * @description
 * Re-exports the Logger subsystem ({@linkcode createLogger}), its entry
 * formatter, and the sanitizer it runs on every context.
 *
 * ```text
 *   @webkrnl/diagnostics
 *   +-- createLogger      the subsystem: id 'logger', featurized, Tab scope
 *   +-- formatEntry       one entry as a line of text
 *   +-- LEVEL_RANK        DEBUG < INFO < WARN < ERROR < FATAL
 *   +-- sanitize          redacts secrets, describes values that cannot be cloned
 *   +-- types             ILogEntry, ILogOptions, ILogQuery, ITraceRecord, ITrace, ILoggerControl, ...
 *   ```
 *
 * @example
 * Registering the Logger
 * ```ts
 * import { createLogger } from '@webkrnl/diagnostics';
 *
 * const kernel = new Kernel([...centralized, createLogger({ console: 'WARN' }), ...subsystems], {
 *   router: queue.router,
 * });
 * ```
 *
 * @example
 * Reading a trace
 * ```ts
 * import type { ILoggerControl } from '@webkrnl/diagnostics';
 *
 * const { commands } = kernel.unit<ILoggerControl>('logger').control!;
 * commands.trace(traceId);
 * ```
 *
 * @author MathAid
 */

export {
  DEFAULT_SENSITIVE_PATTERNS,
  LEVEL_RANK,
  LOGGER_ID,
  LOG_COLLECTION,
  REDACTED,
} from './logger.const';
export { createLogger, formatEntry } from './logger';
export type {
  ILogEntry,
  ILogOptions,
  ILogQuery,
  ILogStorage,
  ILoggerControl,
  ILoggerData,
  ILoggerOptions,
  IObservedPacket,
  ISanitizeOptions,
  IStoredLog,
  ITrace,
  ITraceRecord,
  ITrailSource,
  TExportFormat,
  TTraceKind,
} from './logger.types';
export { sanitize } from './sanitize';
export {
  isExportFormat,
  isTraceKind,
  isLogEntry,
  assertLogEntry,
  isTraceRecord,
  assertTraceRecord,
} from './logger.schema';
export { createLogEntry, createTraceRecord } from './logger.utils';
