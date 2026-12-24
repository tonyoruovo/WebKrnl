import { ValidationError } from '@webkrnl/core';
import { describe, expect, it } from 'vitest';

import { assertCacheEntry, createCacheEntry, isCacheEntry } from '../../src/network';

describe('validators and constructors of the boundary types (M15)', () => {
  it('ICacheEntry: the constructor makes a valid value, and a damaged value is refused', () => {
    const value = createCacheEntry({ status: 200, data: { ok: true }, storedAt: 1, expiresAt: 2 });
    expect(isCacheEntry(value)).toBe(true);
    expect(() => assertCacheEntry(value)).not.toThrow();
    expect(isCacheEntry({ status: '200', data: null, storedAt: 1, expiresAt: 2 })).toBe(false);
    expect(() =>
      assertCacheEntry({ status: '200', data: null, storedAt: 1, expiresAt: 2 }),
    ).toThrow(ValidationError);
    expect(() =>
      createCacheEntry({ status: '200', data: null, storedAt: 1, expiresAt: 2 } as never),
    ).toThrow(ValidationError);
  });
});
