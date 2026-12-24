import { ValidationError } from '@webkrnl/core';
import { describe, expect, it } from 'vitest';

import { assertCacheIndexEntry, createCacheIndexEntry, isCacheIndexEntry } from '../../src/storage';

describe('validators and constructors of the boundary types (M15)', () => {
  it('ICacheIndexEntry: the constructor makes a valid value, and a damaged value is refused', () => {
    const value = createCacheIndexEntry({ written_at: 1 });
    expect(isCacheIndexEntry(value)).toBe(true);
    expect(() => assertCacheIndexEntry(value)).not.toThrow();
    expect(
      isCacheIndexEntry({
        written_at: -1,
        schema_version: 1,
        expires_at: null,
        weight: 1,
        backend: 'cache',
      }),
    ).toBe(false);
    expect(() =>
      assertCacheIndexEntry({
        written_at: -1,
        schema_version: 1,
        expires_at: null,
        weight: 1,
        backend: 'cache',
      }),
    ).toThrow(ValidationError);
    expect(() =>
      createCacheIndexEntry({
        written_at: -1,
        schema_version: 1,
        expires_at: null,
        weight: 1,
        backend: 'cache',
      } as never),
    ).toThrow(ValidationError);
  });
});
