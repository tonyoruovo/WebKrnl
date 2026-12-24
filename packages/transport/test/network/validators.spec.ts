import { describe, expect, it } from 'vitest';

import {
  RETRYABLE_STATUSES,
  isCacheStrategy,
  isHttpMethod,
  isResponseType,
  isRetryableStatus,
} from '../../src/network';

describe('the validators of the value lists', () => {
  const cases: [string, (value: unknown) => boolean, readonly string[], string][] = [
    [
      'isHttpMethod',
      isHttpMethod,
      ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
      'get',
    ],
    [
      'isCacheStrategy',
      isCacheStrategy,
      ['network-only', 'network-first', 'cache-first', 'cache-only'],
      'NETWORK-ONLY',
    ],
    ['isResponseType', isResponseType, ['auto', 'json', 'text', 'blob', 'arrayBuffer'], 'AUTO'],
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

describe('RETRYABLE_STATUSES and isRetryableStatus (C-06)', () => {
  it('is a frozen tuple, and the validator accepts only its statuses', () => {
    expect(Object.isFrozen(RETRYABLE_STATUSES)).toBe(true);
    for (const status of RETRYABLE_STATUSES) expect(isRetryableStatus(status)).toBe(true);
    for (const status of [200, 404, 501, '503']) expect(isRetryableStatus(status)).toBe(false);
  });
});
