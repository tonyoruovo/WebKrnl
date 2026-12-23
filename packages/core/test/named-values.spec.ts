import { describe, expect, expectTypeOf, it } from 'vitest';

import { namedValues, type TCircuitStatus } from '../src';

describe('namedValues (C-06)', () => {
  const CIRCUIT_STATUS = namedValues(['closed', 'open', 'half-open'] as const);

  it('names each value, in upper case with _ for the separators', () => {
    expect(CIRCUIT_STATUS).toEqual({ CLOSED: 'closed', OPEN: 'open', HALF_OPEN: 'half-open' });
    expect(namedValues(['SHA-256', 'a.b', 'x:y', 'p/q', 'two words'] as const)).toEqual({
      SHA_256: 'SHA-256',
      A_B: 'a.b',
      X_Y: 'x:y',
      P_Q: 'p/q',
      TWO_WORDS: 'two words',
    });
  });

  it('returns a frozen object with literal, read-only types', () => {
    expect(Object.isFrozen(CIRCUIT_STATUS)).toBe(true);
    expectTypeOf(CIRCUIT_STATUS.HALF_OPEN).toEqualTypeOf<'half-open'>();
    expect(() => {
      // @ts-expect-error The object is read-only.
      CIRCUIT_STATUS.OPEN = 'shut';
    }).toThrow(TypeError);
  });

  it('lets TypeScript narrow a comparison and a switch', () => {
    const narrow = (status: TCircuitStatus): string => {
      if (status === CIRCUIT_STATUS.HALF_OPEN) {
        expectTypeOf(status).toEqualTypeOf<'half-open'>();
        return 'trial';
      }
      switch (status) {
        case CIRCUIT_STATUS.OPEN:
          expectTypeOf(status).toEqualTypeOf<'open'>();
          return 'refuse';
        default:
          return 'pass';
      }
    };
    expect(['closed', 'open', 'half-open'].map((s) => narrow(s as TCircuitStatus))).toEqual([
      'pass',
      'refuse',
      'trial',
    ]);
  });

  it('refuses a value that has no constant name, and two values with one name', () => {
    expect(() => namedValues(['a+b'] as const)).toThrow(TypeError);
    expect(() => namedValues(['a-b', 'a_b'] as const)).toThrow(/both get the name A_B/);
  });
});
