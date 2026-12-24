import { describe, expect, it } from 'vitest';

import {
  AnalyticsOptionsError,
  AnalyticsSendError,
  assertAnalyticsOptions,
  createBatch,
  EMPTY_HISTOGRAM_SUMMARY,
  isAnalyticsBatch,
  isAnalyticsEvent,
  summarize,
} from '../../src/analytics';

describe('isAnalyticsEvent', () => {
  it('accepts an event and refuses a value without a name or a timestamp', () => {
    expect(isAnalyticsEvent({ name: 'purchase', properties: {}, timestamp: 0 })).toBe(true);
    expect(isAnalyticsEvent({ properties: {}, timestamp: 0 })).toBe(false);
    expect(isAnalyticsEvent({ name: 'purchase', properties: {} })).toBe(false);
    expect(isAnalyticsEvent(null)).toBe(false);
  });
});

describe('isAnalyticsBatch and createBatch', () => {
  it('accepts a batch from createBatch', () => {
    const batch = createBatch({
      id: 'b1',
      sessionId: 's1',
      createdAt: 0,
      counters: new Map([['page.view', 3]]),
      histograms: new Map([['load.ms', [100, 300]]]),
      events: [{ name: 'purchase', properties: { plan: 'pro' }, timestamp: 1 }],
    });
    expect(batch.counters).toEqual({ 'page.view': 3 });
    expect(batch.gauges).toEqual({});
    expect(batch.histograms['load.ms']?.count).toBe(2);
    expect(isAnalyticsBatch(batch)).toBe(true);
  });

  it('refuses a damaged batch', () => {
    expect(isAnalyticsBatch({ id: 'b1' })).toBe(false);
    const batch = createBatch({ id: 'b1', sessionId: 's1', createdAt: 0 });
    expect(isAnalyticsBatch({ ...batch, counters: { a: 'one' } })).toBe(false);
    expect(isAnalyticsBatch({ ...batch, events: [{ name: 'x' }] })).toBe(false);
  });
});

describe('assertAnalyticsOptions', () => {
  it('accepts an endpoint or a send function', () => {
    expect(() => assertAnalyticsOptions({ endpoint: '/t' })).not.toThrow();
    expect(() => assertAnalyticsOptions({ send: async () => {} })).not.toThrow();
  });

  it('throws an AnalyticsOptionsError, which is also a RangeError', () => {
    expect(() => assertAnalyticsOptions({})).toThrow(AnalyticsOptionsError);
    expect(() => assertAnalyticsOptions({ endpoint: '/t', sampleRate: -1 })).toThrow(RangeError);
  });
});

describe('errors and summaries', () => {
  it('AnalyticsSendError names the status', () => {
    const error = new AnalyticsSendError(503);
    expect(error.name).toBe('AnalyticsSendError');
    expect(error.status).toBe(503);
    expect(error.message).toBe('The analytics endpoint answered 503.');
  });

  it('summarize of no values is the empty summary, and it is a copy', () => {
    const summary = summarize([]);
    expect(summary).toEqual(EMPTY_HISTOGRAM_SUMMARY);
    expect(summary).not.toBe(EMPTY_HISTOGRAM_SUMMARY);
    expect(Object.isFrozen(EMPTY_HISTOGRAM_SUMMARY)).toBe(true);
  });
});
