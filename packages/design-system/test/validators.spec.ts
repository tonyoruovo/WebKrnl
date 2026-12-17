import { describe, expect, it } from 'vitest';

import {
  isColorScheme,
  isColorSchemePreference,
  isContrast,
  isContrastPreference,
  isDensity,
  isReducedMotionPreference,
  isTextDirection,
  isTokenDensity,
} from '../src';

describe('the validators of the value lists', () => {
  const cases: [string, (value: unknown) => boolean, readonly string[], string][] = [
    ['isTextDirection', isTextDirection, ['ltr', 'rtl'], 'LTR'],
    ['isColorSchemePreference', isColorSchemePreference, ['system', 'light', 'dark'], 'SYSTEM'],
    ['isContrastPreference', isContrastPreference, ['system', 'normal', 'more'], 'SYSTEM'],
    ['isDensity', isDensity, ['compact', 'comfortable', 'spacious'], 'COMPACT'],
    [
      'isReducedMotionPreference',
      isReducedMotionPreference,
      ['system', 'reduce', 'no-preference'],
      'SYSTEM',
    ],
    ['isColorScheme', isColorScheme, ['light', 'dark'], 'LIGHT'],
    ['isContrast', isContrast, ['normal', 'more'], 'NORMAL'],
    ['isTokenDensity', isTokenDensity, ['compact', 'spacious'], 'COMPACT'],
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
