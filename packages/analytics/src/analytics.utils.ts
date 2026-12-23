/**
 * @fileoverview
 * @summary The helpers of the Analytics subsystem: histogram summaries and batches.
 * @author MathAid
 */

import { EMPTY_HISTOGRAM_SUMMARY } from './analytics.const';
import { assertAnalyticsEvent, assertHistogramSummary } from './analytics.schema';
import type { IAnalyticsBatch, IAnalyticsEvent, IHistogramSummary } from './analytics.types';

/**
 * @summary Summarizes the values of a histogram: count, sum, min, max and percentiles (nearest rank).
 *
 * @example
 * Example 1: Four values
 * ```ts
 * summarize([400, 100, 300, 200]); // { count: 4, sum: 1000, min: 100, max: 400, p50: 200, p90: 400, p99: 400 }
 * ```
 *
 * @example
 * Example 2: No values
 * ```ts
 * summarize([]).count; // 0
 * ```
 *
 * @param {readonly number[]} values The values.
 * @returns {IHistogramSummary} The summary.
 *
 * @public
 */
export function summarize(values: readonly number[]): IHistogramSummary {
  if (values.length === 0) return { ...EMPTY_HISTOGRAM_SUMMARY };
  const sorted = [...values].sort((a, b) => a - b);
  const rank = (p: number) => sorted[Math.max(0, Math.ceil((p / 100) * sorted.length) - 1)]!;
  return {
    count: sorted.length,
    sum: sorted.reduce((sum, v) => sum + v, 0),
    min: sorted[0]!,
    max: sorted[sorted.length - 1]!,
    p50: rank(50),
    p90: rank(90),
    p99: rank(99),
  };
}

/**
 * @summary Creates a batch from the parts of a buffer.
 * @description The counters, gauges and histograms are maps, as the buffer keeps them.
 * Each histogram becomes its {@linkcode summarize | summary}, and the events are copied.
 * @example
 * Example 1: A batch of one counter
 * ```ts
 * createBatch({ id: 'b1', sessionId: 's1', createdAt: 0, counters: new Map([['page.view', 3]]) });
 * ```
 * @example
 * Example 2: The snapshot of a buffer, without an id
 * ```ts
 * createBatch({ id: '', sessionId, createdAt: now(), counters, gauges, histograms, events });
 * ```
 * @param {object} parts The id, the session, the time and the content of the buffer.
 * @returns {IAnalyticsBatch} The batch.
 * @public
 */
export function createBatch(parts: {
  readonly id: string;
  readonly sessionId: string;
  readonly createdAt: number;
  readonly counters?: ReadonlyMap<string, number>;
  readonly gauges?: ReadonlyMap<string, number>;
  readonly histograms?: ReadonlyMap<string, readonly number[]>;
  readonly events?: readonly IAnalyticsEvent[];
}): IAnalyticsBatch {
  return {
    id: parts.id,
    sessionId: parts.sessionId,
    createdAt: parts.createdAt,
    counters: Object.fromEntries(parts.counters ?? []),
    gauges: Object.fromEntries(parts.gauges ?? []),
    histograms: Object.fromEntries(
      [...(parts.histograms ?? [])].map(([name, values]) => [name, summarize(values)]),
    ),
    events: [...(parts.events ?? [])],
  };
}

/**
 * @summary Creates an {@linkcode IHistogramSummary} and checks it.
 * @description A batch carries one summary for each histogram. It crosses the network and Storage. The keys that are not given get their defaults (`count` 0, `sum` 0, `min` 0, `max` 0, `p50` 0, `p90` 0, `p99` 0). The result is a new object.
 * @example
 * Example 1: A value with its defaults
 * ```ts
 * createHistogramSummary({ count: 2, sum: 30, min: 10, max: 20, p50: 10, p90: 20, p99: 20 });
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * createHistogramSummary({ count: -1 } as never); // throws ValidationError
 * ```
 * @param {Omit<IHistogramSummary, 'count' | 'sum' | 'min' | 'max' | 'p50' | 'p90' | 'p99'> & Partial<Pick<IHistogramSummary, 'count' | 'sum' | 'min' | 'max' | 'p50' | 'p90' | 'p99'>>} fields The keys of the value.
 * @returns {IHistogramSummary} The new value.
 * @throws {ValidationError} When a key has a wrong type or value.
 * @public
 */
export function createHistogramSummary(
  fields: Omit<IHistogramSummary, 'count' | 'sum' | 'min' | 'max' | 'p50' | 'p90' | 'p99'> &
    Partial<Pick<IHistogramSummary, 'count' | 'sum' | 'min' | 'max' | 'p50' | 'p90' | 'p99'>>,
): IHistogramSummary {
  const value = { count: 0, sum: 0, min: 0, max: 0, p50: 0, p90: 0, p99: 0, ...fields };
  assertHistogramSummary(value);
  return value as IHistogramSummary;
}

/**
 * @summary Creates an {@linkcode IAnalyticsEvent} and checks it.
 * @description An event goes into a batch, which crosses the network and Storage. The keys that are not given get their defaults (`properties` {}). The result is a new object.
 * @example
 * Example 1: A value with its defaults
 * ```ts
 * createAnalyticsEvent({ name: 'purchase', timestamp: 1 });
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * createAnalyticsEvent({ properties: {}, timestamp: 0 } as never); // throws ValidationError
 * ```
 * @param {Omit<IAnalyticsEvent, 'properties'> & Partial<Pick<IAnalyticsEvent, 'properties'>>} fields The keys of the value.
 * @returns {IAnalyticsEvent} The new value.
 * @throws {ValidationError} When a key has a wrong type or value.
 * @public
 */
export function createAnalyticsEvent(
  fields: Omit<IAnalyticsEvent, 'properties'> & Partial<Pick<IAnalyticsEvent, 'properties'>>,
): IAnalyticsEvent {
  const value = { properties: {}, ...fields };
  assertAnalyticsEvent(value);
  return value as IAnalyticsEvent;
}
