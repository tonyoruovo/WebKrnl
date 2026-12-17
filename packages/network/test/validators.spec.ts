import { describe, expect, it } from 'vitest';

import { isBreakerStatus, isCacheStrategy, isHttpMethod, isResponseType } from '../src';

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
    ['isBreakerStatus', isBreakerStatus, ['closed', 'open', 'half-open'], 'CLOSED'],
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
