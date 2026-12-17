import { describe, expect, it } from 'vitest';

import { isBroadcastOutcome, isCircuitStatus, isDeliveryOutcome } from '../src';

describe('the validators of the value lists', () => {
  const cases: [string, (value: unknown) => boolean, readonly string[], string][] = [
    ['isCircuitStatus', isCircuitStatus, ['CLOSED', 'OPEN', 'HALF_OPEN'], 'closed'],
    ['isDeliveryOutcome', isDeliveryOutcome, ['delivered', 'failed', 'skipped'], 'DELIVERED'],
    ['isBroadcastOutcome', isBroadcastOutcome, ['fanned-out', 'rejected'], 'FANNED-OUT'],
  ];

  it.each(cases)('%s accepts every known value', (_name, validate, values) => {
    for (const value of values) expect(validate(value)).toBe(true);
  });

  it.each(cases)(
    '%s refuses unknown values, other cases and other types',
    (_name, validate, _values, other) => {
      expect(validate('not-a-value')).toBe(false);
      expect(validate(other)).toBe(false);
      expect(validate(1)).toBe(false);
      expect(validate(null)).toBe(false);
    },
  );
});
