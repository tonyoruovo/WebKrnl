import { ValidationError } from '@webkrnl/core';
import { describe, expect, it } from 'vitest';

import {
  assertCanonicalKeySegments,
  assertCorruptEntry,
  assertListResult,
  assertReadResult,
  assertStorageChange,
  assertStorageEnvelope,
  createCanonicalKeySegments,
  createCorruptEntry,
  createListResult,
  createReadResult,
  createStorageChange,
  createStorageEnvelope,
  isCanonicalKeySegments,
  isCorruptEntry,
  isListResult,
  isReadResult,
  isStorageChange,
  isStorageEnvelope,
} from '../../src/storage';

describe('validators and constructors of the boundary types (M15)', () => {
  it('IStorageEnvelope: the constructor makes a valid value, and a damaged value is refused', () => {
    const value = createStorageEnvelope({ payload: '"dark"', written_at: 1, backend: 'memory' });
    expect(isStorageEnvelope(value)).toBe(true);
    expect(() => assertStorageEnvelope(value)).not.toThrow();
    expect(
      isStorageEnvelope({
        payload: 'x',
        schema_version: 1,
        written_at: 1,
        expires_at: null,
        weight: 1,
        backend: 'disk',
      }),
    ).toBe(false);
    expect(() =>
      assertStorageEnvelope({
        payload: 'x',
        schema_version: 1,
        written_at: 1,
        expires_at: null,
        weight: 1,
        backend: 'disk',
      }),
    ).toThrow(ValidationError);
    expect(() =>
      createStorageEnvelope({
        payload: 'x',
        schema_version: 1,
        written_at: 1,
        expires_at: null,
        weight: 1,
        backend: 'disk',
      } as never),
    ).toThrow(ValidationError);
  });
  it('IStorageChange: the constructor makes a valid value, and a damaged value is refused', () => {
    const value = createStorageChange({ collection: 'cart', key: 'items', op: 'set' });
    expect(isStorageChange(value)).toBe(true);
    expect(() => assertStorageChange(value)).not.toThrow();
    expect(isStorageChange({ collection: 'cart', key: 'items', op: 'put', remote: false })).toBe(
      false,
    );
    expect(() =>
      assertStorageChange({ collection: 'cart', key: 'items', op: 'put', remote: false }),
    ).toThrow(ValidationError);
    expect(() =>
      createStorageChange({ collection: 'cart', key: 'items', op: 'put', remote: false } as never),
    ).toThrow(ValidationError);
  });
  it('ICanonicalKeySegments: the constructor makes a valid value, and a damaged value is refused', () => {
    const value = createCanonicalKeySegments({
      domain: 'shop',
      callingModule: 'cart',
      actualKey: 'items',
    });
    expect(isCanonicalKeySegments(value)).toBe(true);
    expect(() => assertCanonicalKeySegments(value)).not.toThrow();
    expect(
      isCanonicalKeySegments({
        domain: 'shop',
        platform: 'tv',
        platformVersion: 1,
        callingModule: 'cart',
        actualKey: 'items',
      }),
    ).toBe(false);
    expect(() =>
      assertCanonicalKeySegments({
        domain: 'shop',
        platform: 'tv',
        platformVersion: 1,
        callingModule: 'cart',
        actualKey: 'items',
      }),
    ).toThrow(ValidationError);
    expect(() =>
      createCanonicalKeySegments({
        domain: 'shop',
        platform: 'tv',
        platformVersion: 1,
        callingModule: 'cart',
        actualKey: 'items',
      } as never),
    ).toThrow(ValidationError);
  });
  it('IReadResult: the constructor makes a valid value, and a damaged value is refused', () => {
    const value = createReadResult({ found: true, value: 'dark' });
    expect(isReadResult(value)).toBe(true);
    expect(() => assertReadResult(value)).not.toThrow();
    expect(isReadResult({ value: 'dark' })).toBe(false);
    expect(() => assertReadResult({ value: 'dark' })).toThrow(ValidationError);
    expect(() => createReadResult({ value: 'dark' } as never)).toThrow(ValidationError);
  });
  it('IListResult: the constructor makes a valid value, and a damaged value is refused', () => {
    const value = createListResult({ entries: [{ key: 'a', value: 1 }] });
    expect(isListResult(value)).toBe(true);
    expect(() => assertListResult(value)).not.toThrow();
    expect(isListResult({ entries: [{ value: 1 }], corrupt: [] })).toBe(false);
    expect(() => assertListResult({ entries: [{ value: 1 }], corrupt: [] })).toThrow(
      ValidationError,
    );
    expect(() => createListResult({ entries: [{ value: 1 }], corrupt: [] } as never)).toThrow(
      ValidationError,
    );
  });
  it('ICorruptEntry: the constructor makes a valid value, and a damaged value is refused', () => {
    const value = createCorruptEntry({
      collection: 'cart',
      key: 'items',
      reason: 'The HMAC does not match.',
    });
    expect(isCorruptEntry(value)).toBe(true);
    expect(() => assertCorruptEntry(value)).not.toThrow();
    expect(isCorruptEntry({ collection: 'cart', key: 'items' })).toBe(false);
    expect(() => assertCorruptEntry({ collection: 'cart', key: 'items' })).toThrow(ValidationError);
    expect(() => createCorruptEntry({ collection: 'cart', key: 'items' } as never)).toThrow(
      ValidationError,
    );
  });
});
