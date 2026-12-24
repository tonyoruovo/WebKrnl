import { describe, expect, it } from 'vitest';

import {
  AppearanceValueError,
  checkTokens,
  DEFAULT_TOKENS,
  DesignSystemNotRunningError,
  DesignTokenError,
} from '../../src/design-system';

describe('the errors of the Design System', () => {
  it('a bad token name throws DesignTokenError, which is a RangeError', () => {
    const bad = { ...DEFAULT_TOKENS, base: { ...DEFAULT_TOKENS.base, 'Not A Name': '1px' } };
    expect(() => checkTokens(bad)).toThrow(DesignTokenError);
    expect(() => checkTokens(bad)).toThrow(RangeError);
  });

  it('the classes have their own names', () => {
    expect(new AppearanceValueError('x')).toBeInstanceOf(RangeError);
    expect(new AppearanceValueError('x').name).toBe('AppearanceValueError');
    expect(new DesignSystemNotRunningError().message).toBe('The Design System does not run.');
  });
});
