import { ValidationError } from '@webkrnl/core';
import { describe, expect, it } from 'vitest';

import { assertSettingRecord, createSettingRecord, isSettingRecord } from '../../src/settings';

describe('validators and constructors of the boundary types (M15)', () => {
  it('ISettingRecord: the constructor makes a valid value, and a damaged value is refused', () => {
    const value = createSettingRecord({ key: 'theme', value: 'dark', timestamp: 1 });
    expect(isSettingRecord(value)).toBe(true);
    expect(() => assertSettingRecord(value)).not.toThrow();
    expect(isSettingRecord({ key: 'theme', value: 'dark' })).toBe(false);
    expect(() => assertSettingRecord({ key: 'theme', value: 'dark' })).toThrow(ValidationError);
    expect(() => createSettingRecord({ key: 'theme', value: 'dark' } as never)).toThrow(
      ValidationError,
    );
  });
});
