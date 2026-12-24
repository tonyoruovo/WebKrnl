import { ValidationError } from '@webkrnl/core';
import { describe, expect, it } from 'vitest';

import {
  assertAnalyticsEvent,
  assertHistogramSummary,
  createAnalyticsEvent,
  createHistogramSummary,
  isAnalyticsEvent,
  isHistogramSummary,
} from '../../src/analytics';

describe('validators and constructors of the boundary types (M15)', () => {
  it('IHistogramSummary: the constructor makes a valid value, and a damaged value is refused', () => {
    const value = createHistogramSummary({
      count: 2,
      sum: 30,
      min: 10,
      max: 20,
      p50: 10,
      p90: 20,
      p99: 20,
    });
    expect(isHistogramSummary(value)).toBe(true);
    expect(() => assertHistogramSummary(value)).not.toThrow();
    expect(isHistogramSummary({ count: -1 })).toBe(false);
    expect(() => assertHistogramSummary({ count: -1 })).toThrow(ValidationError);
    expect(() => createHistogramSummary({ count: -1 } as never)).toThrow(ValidationError);
  });
  it('IAnalyticsEvent: the constructor makes a valid value, and a damaged value is refused', () => {
    const value = createAnalyticsEvent({ name: 'purchase', timestamp: 1 });
    expect(isAnalyticsEvent(value)).toBe(true);
    expect(() => assertAnalyticsEvent(value)).not.toThrow();
    expect(isAnalyticsEvent({ properties: {}, timestamp: 0 })).toBe(false);
    expect(() => assertAnalyticsEvent({ properties: {}, timestamp: 0 })).toThrow(ValidationError);
    expect(() => createAnalyticsEvent({ properties: {}, timestamp: 0 } as never)).toThrow(
      ValidationError,
    );
  });
});
