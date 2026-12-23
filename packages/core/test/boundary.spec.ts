import { describe, expect, it } from 'vitest';

import {
  EMPTY_TRAIL,
  ValidationError,
  assertFingerprint,
  assertPacketEnvelope,
  assertPersistedState,
  createEnvelope,
  createPersistedState,
  isFingerprint,
  isFingerprintTrail,
  isPacketEnvelope,
  isPersistedState,
  makeFingerprint,
  makeFingerprintTrail,
} from '../src';

describe('validators of the boundary types of core (M15)', () => {
  const envelope = createEnvelope(
    { eventId: 'auth:changed', payload: { user: 'ada' } },
    { source: 'auth', scope: 'tab', ids: () => 'id-1', now: () => 1 },
  );

  it('accepts what the constructors make', () => {
    expect(isFingerprint(makeFingerprint('auth', 'sent'))).toBe(true);
    expect(isFingerprintTrail(EMPTY_TRAIL)).toBe(true);
    expect(isFingerprintTrail(makeFingerprintTrail([makeFingerprint('auth', 'sent')], 2))).toBe(
      true,
    );
    expect(isPacketEnvelope(envelope)).toBe(true);
    expect(isPersistedState(createPersistedState({ theme: 'dark' }, 2))).toBe(true);
  });

  it('refuses damaged values', () => {
    expect(isFingerprint({ actionName: '' })).toBe(false);
    expect(isFingerprintTrail({ entries: 'none', dropped: 0 })).toBe(false);
    expect(isPacketEnvelope({ ...envelope, importance: 'URGENT' })).toBe(false);
    expect(isPacketEnvelope(null)).toBe(false);
    expect(isPersistedState({ version: '2', data: {} })).toBe(false);
    expect(isPersistedState({ version: 1, data: null })).toBe(false);
  });

  it('throws a ValidationError that names the type and the first issue', () => {
    expect(() => assertPacketEnvelope(envelope)).not.toThrow();
    try {
      assertFingerprint({ actionName: 'sent' });
      expect.unreachable();
    } catch (error) {
      expect(error).toBeInstanceOf(ValidationError);
      expect(error).toBeInstanceOf(TypeError);
      expect((error as ValidationError).typeName).toBe('IFingerprint');
      expect((error as Error).message).toContain('valueType');
    }
    expect(() => assertPersistedState({ data: {} })).toThrow(ValidationError);
  });

  it('createPersistedState copies the data and refuses a bad version', () => {
    const data = { theme: 'dark' };
    const state = createPersistedState(data);
    expect(state).toEqual({ version: 1, data: { theme: 'dark' } });
    expect(state.data).not.toBe(data);
    expect(() => createPersistedState({}, -1)).toThrow(ValidationError);
  });
});
