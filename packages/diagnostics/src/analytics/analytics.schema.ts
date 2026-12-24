/**
 * @fileoverview
 * @summary The validators of the Analytics subsystem.
 * @author MathAid
 */

import { isPOJO, ValidationError } from '@webkrnl/core';

import { AnalyticsOptionsError } from './analytics.error';
import type {
  IAnalyticsBatch,
  IAnalyticsEvent,
  IAnalyticsOptions,
  IHistogramSummary,
} from './analytics.types';

/**
 * @summary Tells whether every value of a record is a number.
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` for a plain object of numbers.
 * @internal
 */
function isNumberMap(value: unknown): value is Record<PropertyKey, number> {
  return isPOJO(value) && Object.values(value).every((v) => typeof v === 'number');
}

/**
 * @summary Tells whether a value is an {@linkcode IAnalyticsEvent}.
 * @example
 * Example 1: A valid event
 * ```ts
 * isAnalyticsEvent({ name: 'purchase', properties: {}, timestamp: 0 }); // true
 * ```
 * @example
 * Example 2: An event without a name
 * ```ts
 * isAnalyticsEvent({ properties: {}, timestamp: 0 }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` has a name, properties and a timestamp.
 * @public
 */
export function isAnalyticsEvent(value: unknown): value is IAnalyticsEvent {
  return (
    isPOJO(value) &&
    typeof value.name === 'string' &&
    isPOJO(value.properties) &&
    typeof value.timestamp === 'number'
  );
}

/**
 * @summary Tells whether a value is an {@linkcode IAnalyticsBatch}.
 * @description Analytics uses it for the batches that it reads back from Storage, so a
 * damaged entry is not sent.
 * @example
 * Example 1: A batch read back from Storage
 * ```ts
 * if (!isAnalyticsBatch(entry.value)) await collection.delete(entry.key);
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * isAnalyticsBatch({ id: 'b1' }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` has every field of a batch.
 * @public
 */
export function isAnalyticsBatch(value: unknown): value is IAnalyticsBatch {
  return (
    isPOJO(value) &&
    typeof value.id === 'string' &&
    typeof value.sessionId === 'string' &&
    typeof value.createdAt === 'number' &&
    isNumberMap(value.counters) &&
    isNumberMap(value.gauges) &&
    isPOJO(value.histograms) &&
    Array.isArray(value.events) &&
    value.events.every(isAnalyticsEvent)
  );
}

/**
 * @summary Throws when a value is not an {@linkcode IAnalyticsBatch}.
 * @example
 * Example 1: A batch read back from Storage
 * ```ts
 * assertAnalyticsBatch(entry.value); // entry.value is now typed as IAnalyticsBatch
 * ```
 * @example
 * Example 2: A damaged batch
 * ```ts
 * assertAnalyticsBatch({ id: 'b1' }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode IAnalyticsBatch}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode IAnalyticsBatch}.
 * @public
 */
export function assertAnalyticsBatch(value: unknown): asserts value is IAnalyticsBatch {
  if (!isAnalyticsBatch(value)) throw new ValidationError('IAnalyticsBatch');
}

/**
 * @summary Throws when the options of Analytics cannot work.
 * @example
 * Example 1: Valid options
 * ```ts
 * assertAnalyticsOptions({ endpoint: '/t/batch' }); // returns
 * ```
 * @example
 * Example 2: Invalid options
 * ```ts
 * assertAnalyticsOptions({ endpoint: '/t', sampleRate: -1 }); // throws AnalyticsOptionsError
 * ```
 * @param {IAnalyticsOptions} options The options.
 * @returns {void}
 * @throws {AnalyticsOptionsError} Without `endpoint` and without `send`, or for a `sampleRate` outside 0 to 1.
 * @public
 */
export function assertAnalyticsOptions(
  options: IAnalyticsOptions,
): asserts options is IAnalyticsOptions {
  if (!options.endpoint && !options.send) {
    throw new AnalyticsOptionsError('Analytics needs an endpoint or a send function.');
  }
  const sampleRate = options.sampleRate;
  if (sampleRate !== undefined && !(sampleRate >= 0 && sampleRate <= 1)) {
    throw new AnalyticsOptionsError('sampleRate must be from 0 to 1.');
  }
}

/**
 * @summary Tells whether a value is an {@linkcode IHistogramSummary}.
 * @description A batch carries one summary for each histogram. It crosses the network and Storage. Check a value that comes from outside the program before you use it.
 * @example
 * Example 1: A valid value
 * ```ts
 * isHistogramSummary(createHistogramSummary({ count: 2, sum: 30, min: 10, max: 20, p50: 10, p90: 20, p99: 20 })); // true
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * isHistogramSummary({ count: -1 }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode IHistogramSummary}.
 * @public
 */
export function isHistogramSummary(value: unknown): value is IHistogramSummary {
  return (
    isPOJO(value) &&
    Number.isInteger(value.count) &&
    (value.count as number) >= 0 &&
    typeof value.sum === 'number' &&
    Number.isFinite(value.sum) &&
    typeof value.min === 'number' &&
    Number.isFinite(value.min) &&
    typeof value.max === 'number' &&
    Number.isFinite(value.max) &&
    typeof value.p50 === 'number' &&
    Number.isFinite(value.p50) &&
    typeof value.p90 === 'number' &&
    Number.isFinite(value.p90) &&
    typeof value.p99 === 'number' &&
    Number.isFinite(value.p99)
  );
}

/**
 * @summary Throws when a value is not an {@linkcode IHistogramSummary}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertHistogramSummary(value); // value is now typed as IHistogramSummary
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertHistogramSummary({ count: -1 }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode IHistogramSummary}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode IHistogramSummary}.
 * @public
 */
export function assertHistogramSummary(value: unknown): asserts value is IHistogramSummary {
  if (!isHistogramSummary(value)) throw new ValidationError('IHistogramSummary');
}

/**
 * @summary Throws when a value is not an {@linkcode IAnalyticsEvent}.
 * @example
 * Example 1: Checking a value that comes from outside
 * ```ts
 * assertAnalyticsEvent(value); // value is now typed as IAnalyticsEvent
 * ```
 * @example
 * Example 2: A damaged value
 * ```ts
 * assertAnalyticsEvent({ properties: {}, timestamp: 0 }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode IAnalyticsEvent}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode IAnalyticsEvent}.
 * @public
 */
export function assertAnalyticsEvent(value: unknown): asserts value is IAnalyticsEvent {
  if (!isAnalyticsEvent(value)) throw new ValidationError('IAnalyticsEvent');
}
