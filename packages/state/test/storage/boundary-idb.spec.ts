import { ValidationError } from '@webkrnl/core';
import { describe, expect, it } from 'vitest';

import { assertDBRecord, createDBRecord, isDBRecord } from '../../src/storage';

describe('validators and constructors of the boundary types (M15)', () => {
  it('IDBRecord: the constructor makes a valid value, and a damaged value is refused', () => {
    const value = createDBRecord({
      key: 'shop:browser:1:cart:items',
      payload: '[]',
      written_at: 1,
    });
    expect(isDBRecord(value)).toBe(true);
    expect(() => assertDBRecord(value)).not.toThrow();
    expect(
      isDBRecord({
        key: '',
        payload: '[]',
        schema_version: 1,
        written_at: 1,
        expires_at: null,
        weight: 1,
        backend: 'indexeddb',
      }),
    ).toBe(false);
    expect(() =>
      assertDBRecord({
        key: '',
        payload: '[]',
        schema_version: 1,
        written_at: 1,
        expires_at: null,
        weight: 1,
        backend: 'indexeddb',
      }),
    ).toThrow(ValidationError);
    expect(() =>
      createDBRecord({
        key: '',
        payload: '[]',
        schema_version: 1,
        written_at: 1,
        expires_at: null,
        weight: 1,
        backend: 'indexeddb',
      } as never),
    ).toThrow(ValidationError);
  });
});
