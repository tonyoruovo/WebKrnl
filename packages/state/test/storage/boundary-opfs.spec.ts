import { ValidationError } from '@webkrnl/core';
import { describe, expect, it } from 'vitest';

import { assertManifestEntry, createManifestEntry, isManifestEntry } from '../../src/storage';

describe('validators and constructors of the boundary types (M15)', () => {
  it('IManifestEntry: the constructor makes a valid value, and a damaged value is refused', () => {
    const value = createManifestEntry({
      written_at: 1,
      filePath: 'shop/cart/items',
      byteLength: 2,
    });
    expect(isManifestEntry(value)).toBe(true);
    expect(() => assertManifestEntry(value)).not.toThrow();
    expect(
      isManifestEntry({
        written_at: 1,
        filePath: '',
        byteLength: -1,
        schema_version: 1,
        expires_at: null,
        weight: 1,
        backend: 'opfs',
      }),
    ).toBe(false);
    expect(() =>
      assertManifestEntry({
        written_at: 1,
        filePath: '',
        byteLength: -1,
        schema_version: 1,
        expires_at: null,
        weight: 1,
        backend: 'opfs',
      }),
    ).toThrow(ValidationError);
    expect(() =>
      createManifestEntry({
        written_at: 1,
        filePath: '',
        byteLength: -1,
        schema_version: 1,
        expires_at: null,
        weight: 1,
        backend: 'opfs',
      } as never),
    ).toThrow(ValidationError);
  });
});
