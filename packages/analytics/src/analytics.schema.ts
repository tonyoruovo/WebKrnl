/**
 * @fileoverview
 * @summary The validators of the Analytics subsystem.
 * @author MathAid
 */

import { isPOJO } from '@webkrnl/core';

import { AnalyticsOptionsError } from './analytics.error';
import type { IAnalyticsBatch, IAnalyticsEvent, IAnalyticsOptions } from './analytics.types';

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
