/**
 * @fileoverview
 * @summary The constants of `@webkrnl/logger`.
 * @author MathAid
 */

import type { TLogLevel } from '@webkrnl/core';

/**
 * @summary The id the Logger registers under.
 * @constant {'logger'}
 * @public
 */
export const LOGGER_ID = 'logger';

/**
 * @summary The name of the Storage collection that keeps log entries.
 * @public
 */
export const LOG_COLLECTION = 'logger.entries';

/**
 * @summary The rank of each level: an entry is kept when its rank is at least the threshold's.
 * @constant {Readonly<Record<TLogLevel, number>>}
 * @public
 */
export const LEVEL_RANK: Readonly<Record<TLogLevel, number>> = {
  DEBUG: 0,
  INFO: 1,
  WARN: 2,
  ERROR: 3,
  FATAL: 4,
};

/** @summary Console methods per level. @internal */
export const CONSOLE_METHOD: Readonly<Record<TLogLevel, 'debug' | 'info' | 'warn' | 'error'>> = {
  DEBUG: 'debug',
  INFO: 'info',
  WARN: 'warn',
  ERROR: 'error',
  FATAL: 'error',
};

/** @summary Log levels for packet outcomes worth an entry. @internal */
export const OUTCOME_LEVEL: Readonly<Record<string, TLogLevel>> = {
  failed: 'ERROR',
  'dead-lettered': 'ERROR',
  rejected: 'WARN',
};

/**
 * @summary Key fragments treated as sensitive by default, matched case-insensitively.
 * @constant {readonly string[]}
 * @public
 */
export const DEFAULT_SENSITIVE_PATTERNS: readonly string[] = [
  'token',
  'password',
  'passwd',
  'secret',
  'authorization',
  'cookie',
  'credential',
  'apikey',
  'api_key',
  'api-key',
  'private',
];

/**
 * @summary What a redacted value is replaced with.
 * @constant {'[REDACTED]'}
 * @public
 */
export const REDACTED = '[REDACTED]';

/**
 * @summary Every export format.
 * @description The values of {@linkcode TExportFormat}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isExportFormat} to test a value.
 * @constant
 * @internal
 */
export const EXPORT_FORMATS = Object.freeze(['json', 'text'] as const);

/**
 * @summary Every trace kind.
 * @description The values of {@linkcode TTraceKind}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isTraceKind} to test a value.
 * @constant
 * @internal
 */
export const TRACE_KINDS = Object.freeze(['packet', 'broadcast'] as const);
