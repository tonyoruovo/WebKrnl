/**
 * @fileoverview
 * @summary The types of the Diagnostics group.
 * @author MathAid
 */

import type { ISubsystemDefinition } from '@webkrnl/core';

import type { IAnalyticsOptions } from './analytics/analytics.types';
import type { ILoggerOptions } from './logger/logger.types';

/**
 * @summary Options of {@linkcode createDiagnostics}: the options of each member.
 * @description The Logger is on by default, and `false` leaves it out.
 * Analytics needs an endpoint or a `send` function, so it is in the group
 * only with its options.
 * @example
 * Example 1: The Logger only
 * ```ts
 * const options: IDiagnosticsOptions = {};
 * ```
 * @example
 * Example 2: With Analytics
 * ```ts
 * const options: IDiagnosticsOptions = { analytics: { endpoint: '/collect' } };
 * ```
 * @public
 */
export interface IDiagnosticsOptions {
  /**
   * @summary The options of the Logger, or `false` to leave it out.
   */
  readonly logger?: ILoggerOptions | false;
  /**
   * @summary The options of Analytics. Without them, the group has no Analytics.
   */
  readonly analytics?: IAnalyticsOptions;
  /**
   * @summary More members of the group, from the application (ARCHITECTURE §24.5, §26.3).
   * @description Each one is a subsystem definition. Its id must not be the id of a built-in member.
   */
  readonly features?: readonly ISubsystemDefinition[];
}
