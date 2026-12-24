/**
 * @fileoverview
 * @module @webkrnl/diagnostics
 * @summary The public API of `@webkrnl/diagnostics`.
 * @description
 * Re-exports the Analytics subsystem ({@linkcode createAnalytics}), its
 * helpers, validators, errors and types.
 *
 * ```text
 *   @webkrnl/diagnostics
 *   +-- createAnalytics       the subsystem: id 'analytics', featurized, Tab scope, requires Consent
 *   +-- summarize, createBatch
 *   +-- isAnalyticsEvent, isAnalyticsBatch, assertAnalyticsOptions
 *   +-- AnalyticsOptionsError, AnalyticsSendError
 *   +-- ANALYTICS_ID, ANALYTICS_OUTBOX, the DEFAULT_* options
 *   +-- types                 IAnalyticsControl, IAnalyticsData, IAnalyticsBatch, IAnalyticsEvent,
 *                             IAnalyticsOptions, IHistogramSummary
 *   ```
 *
 * @example
 * Registering it
 * ```ts
 * import { createAnalytics } from '@webkrnl/diagnostics';
 *
 * const kernel = new Kernel([...centralized, createConsent(), createNetwork(), createAnalytics({ endpoint: '/t/batch' })]);
 * ```
 *
 * @example
 * Recording
 * ```ts
 * kernel.unit<IAnalyticsControl>('analytics').control!.commands.track('search', { results: 12 });
 * ```
 *
 * @author MathAid
 */

export { createAnalytics } from './analytics';
export {
  ANALYTICS_ID,
  ANALYTICS_OUTBOX,
  DEFAULT_BATCH_SIZE,
  DEFAULT_FLUSH_INTERVAL_MS,
  DEFAULT_MAX_HISTOGRAM_VALUES,
  DEFAULT_MAX_STORED,
  DEFAULT_SAMPLE_RATE,
  EMPTY_HISTOGRAM_SUMMARY,
} from './analytics.const';
export { AnalyticsOptionsError, AnalyticsSendError } from './analytics.error';
export {
  assertAnalyticsOptions,
  isAnalyticsBatch,
  isAnalyticsEvent,
  isHistogramSummary,
  assertHistogramSummary,
  assertAnalyticsEvent,
  assertAnalyticsBatch,
} from './analytics.schema';
export type {
  IAnalyticsBatch,
  IAnalyticsControl,
  IAnalyticsData,
  IAnalyticsEvent,
  IAnalyticsOptions,
  IHistogramSummary,
} from './analytics.types';
export {
  createBatch,
  summarize,
  createHistogramSummary,
  createAnalyticsEvent,
} from './analytics.utils';
