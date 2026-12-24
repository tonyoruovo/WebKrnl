import { ValidationError } from '@webkrnl/core';
import { describe, expect, it } from 'vitest';

import {
  assertAuthChanged,
  assertAuthSession,
  assertAuthUser,
  createAuthChanged,
  createAuthSession,
  createAuthUser,
  isAuthChanged,
  isAuthSession,
  isAuthUser,
} from '../../src/auth';

describe('validators and constructors of the boundary types (M15)', () => {
  it('IAuthUser: the constructor makes a valid value, and a damaged value is refused', () => {
    const value = createAuthUser({ id: 'u1', name: 'Ada' });
    expect(isAuthUser(value)).toBe(true);
    expect(() => assertAuthUser(value)).not.toThrow();
    expect(isAuthUser({ id: '', roles: [] })).toBe(false);
    expect(() => assertAuthUser({ id: '', roles: [] })).toThrow(ValidationError);
    expect(() => createAuthUser({ id: '', roles: [] } as never)).toThrow(ValidationError);
  });
  it('IAuthSession: the constructor makes a valid value, and a damaged value is refused', () => {
    const value = createAuthSession({ user: createAuthUser({ id: 'u1' }), accessToken: 'token-1' });
    expect(isAuthSession(value)).toBe(true);
    expect(() => assertAuthSession(value)).not.toThrow();
    expect(isAuthSession({ user: { id: 'u1' }, accessToken: 'token-1' })).toBe(false);
    expect(() => assertAuthSession({ user: { id: 'u1' }, accessToken: 'token-1' })).toThrow(
      ValidationError,
    );
    expect(() =>
      createAuthSession({ user: { id: 'u1' }, accessToken: 'token-1' } as never),
    ).toThrow(ValidationError);
  });
  it('IAuthChanged: the constructor makes a valid value, and a damaged value is refused', () => {
    const value = createAuthChanged({ status: 'AUTHENTICATED', userId: 'u1', reason: 'login' });
    expect(isAuthChanged(value)).toBe(true);
    expect(() => assertAuthChanged(value)).not.toThrow();
    expect(isAuthChanged({ status: 'signed-in', userId: null, reason: 'login' })).toBe(false);
    expect(() => assertAuthChanged({ status: 'signed-in', userId: null, reason: 'login' })).toThrow(
      ValidationError,
    );
    expect(() =>
      createAuthChanged({ status: 'signed-in', userId: null, reason: 'login' } as never),
    ).toThrow(ValidationError);
  });
});
