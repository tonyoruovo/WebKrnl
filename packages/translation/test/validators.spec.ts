import { describe, expect, it } from 'vitest';

import { isCurrencyDisplay, isDateNodeType, isTextDirection } from '../src';

describe('the validators of the value lists', () => {
  const cases: [string, (value: unknown) => boolean, readonly string[], string][] = [
    ['isDateNodeType', isDateNodeType, ['date', 'time'], 'DATE'],
    ['isTextDirection', isTextDirection, ['ltr', 'rtl'], 'LTR'],
    ['isCurrencyDisplay', isCurrencyDisplay, ['symbol', 'code', 'name', 'narrowSymbol'], 'SYMBOL'],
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
