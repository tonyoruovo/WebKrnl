import { ValidationError } from '@webkrnl/core';
import { describe, expect, it } from 'vitest';

import {
  assertKeyMaterial,
  assertKeyRecord,
  assertKeysChanged,
  createKeyMaterial,
  createKeyRecord,
  createKeysChanged,
  isKeyMaterial,
  isKeyRecord,
  isKeysChanged,
} from '../../src/crypto';

describe('validators and constructors of the boundary types (M15)', () => {
  it('IKeysChanged: the constructor makes a valid value, and a damaged value is refused', () => {
    const value = createKeysChanged({ change: 'rotated', purpose: 'encrypt', keyId: 'k2' });
    expect(isKeysChanged(value)).toBe(true);
    expect(() => assertKeysChanged(value)).not.toThrow();
    expect(isKeysChanged({ change: 'deleted', purpose: null, keyId: null })).toBe(false);
    expect(() => assertKeysChanged({ change: 'deleted', purpose: null, keyId: null })).toThrow(
      ValidationError,
    );
    expect(() =>
      createKeysChanged({ change: 'deleted', purpose: null, keyId: null } as never),
    ).toThrow(ValidationError);
  });
  it('IKeyMaterial: the constructor makes a valid value, and a damaged value is refused', () => {
    const value = createKeyMaterial({ encrypt: 'a2V5' });
    expect(isKeyMaterial(value)).toBe(true);
    expect(() => assertKeyMaterial(value)).not.toThrow();
    expect(isKeyMaterial({ hmac: 'a2V5' })).toBe(false);
    expect(() => assertKeyMaterial({ hmac: 'a2V5' })).toThrow(ValidationError);
    expect(() => createKeyMaterial({ hmac: 'a2V5' } as never)).toThrow(ValidationError);
  });
  it('IKeyRecord: a damaged value is refused', () => {
    expect(
      isKeyRecord({
        id: 'k1',
        purpose: 'encrypt',
        key: 'raw',
        createdAt: 1,
        active: true,
        persisted: true,
      }),
    ).toBe(false);
    expect(() =>
      assertKeyRecord({
        id: 'k1',
        purpose: 'encrypt',
        key: 'raw',
        createdAt: 1,
        active: true,
        persisted: true,
      }),
    ).toThrow(ValidationError);
  });

  it('IKeyRecord: the constructor accepts a real CryptoKey', async () => {
    const key = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, false, [
      'encrypt',
      'decrypt',
    ]);
    const record = createKeyRecord({ id: 'k1', purpose: 'encrypt', key, createdAt: 1 });
    expect(record).toMatchObject({ id: 'k1', active: true, persisted: true });
    expect(isKeyRecord(record)).toBe(true);
  });
});
