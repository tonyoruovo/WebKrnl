import { describe, expect, it } from 'vitest';

import { isAuthChangeReason, isAuthPersist, isAuthStatus } from '../../src/auth';

describe('the validators of the value lists', () => {
  const cases: [string, (value: unknown) => boolean, readonly string[], string][] = [
    [
      'isAuthStatus',
      isAuthStatus,
      ['UNAUTHENTICATED', 'AUTHENTICATING', 'AUTHENTICATED', 'EXPIRED', 'ERROR'],
      'unauthenticated',
    ],
    [
      'isAuthChangeReason',
      isAuthChangeReason,
      ['login', 'logout', 'refresh', 'expired', 'restore'],
      'LOGIN',
    ],
    ['isAuthPersist', isAuthPersist, ['encrypted', 'plain'], 'ENCRYPTED'],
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
