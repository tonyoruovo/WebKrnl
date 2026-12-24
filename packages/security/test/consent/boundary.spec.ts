import { ValidationError } from '@webkrnl/core';
import { describe, expect, it } from 'vitest';

import { assertConsentRecord, createConsentRecord, isConsentRecord } from '../../src/consent';

describe('validators and constructors of the boundary types (M15)', () => {
  it('IConsentRecord: the constructor makes a valid value, and a damaged value is refused', () => {
    const value = createConsentRecord({ category: 'analytics', granted: true, timestamp: 1 });
    expect(isConsentRecord(value)).toBe(true);
    expect(() => assertConsentRecord(value)).not.toThrow();
    expect(
      isConsentRecord({ category: 'analytics', granted: 'yes', timestamp: 1, policyVersion: 1 }),
    ).toBe(false);
    expect(() =>
      assertConsentRecord({
        category: 'analytics',
        granted: 'yes',
        timestamp: 1,
        policyVersion: 1,
      }),
    ).toThrow(ValidationError);
    expect(() =>
      createConsentRecord({
        category: 'analytics',
        granted: 'yes',
        timestamp: 1,
        policyVersion: 1,
      } as never),
    ).toThrow(ValidationError);
  });
});
