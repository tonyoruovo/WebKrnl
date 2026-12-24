import { describe, expect, it } from 'vitest';

import { isHashAlgorithm, isKeyChange, isKeyPurpose } from '../../src/crypto';

describe('the validators of the value lists', () => {
  const cases: [string, (value: unknown) => boolean, readonly string[], string][] = [
    ['isKeyPurpose', isKeyPurpose, ['encrypt', 'hmac', 'sign'], 'ENCRYPT'],
    ['isHashAlgorithm', isHashAlgorithm, ['SHA-256', 'SHA-384', 'SHA-512'], 'sha-256'],
    ['isKeyChange', isKeyChange, ['rotated', 'forgotten'], 'ROTATED'],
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
