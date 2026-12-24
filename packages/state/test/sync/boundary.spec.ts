import { ValidationError } from '@webkrnl/core';
import { describe, expect, it } from 'vitest';

import {
  assertChange,
  assertRemoteChange,
  createChange,
  createRemoteChange,
  isChange,
  isRemoteChange,
} from '../../src/sync';

describe('validators and constructors of the boundary types (M15)', () => {
  it('IChange: the constructor makes a valid value, and a damaged value is refused', () => {
    const value = createChange({
      id: 'c1',
      entity: 'notes',
      entityId: 'n1',
      op: 'update',
      data: { text: 'hi' },
      createdAt: 1,
      seq: 1,
    });
    expect(isChange(value)).toBe(true);
    expect(() => assertChange(value)).not.toThrow();
    expect(
      isChange({
        id: 'c1',
        entity: 'notes',
        entityId: 'n1',
        op: 'patch',
        data: null,
        createdAt: 1,
        seq: 1,
        attempts: 0,
        state: 'waiting',
        force: false,
        error: null,
      }),
    ).toBe(false);
    expect(() =>
      assertChange({
        id: 'c1',
        entity: 'notes',
        entityId: 'n1',
        op: 'patch',
        data: null,
        createdAt: 1,
        seq: 1,
        attempts: 0,
        state: 'waiting',
        force: false,
        error: null,
      }),
    ).toThrow(ValidationError);
    expect(() =>
      createChange({
        id: 'c1',
        entity: 'notes',
        entityId: 'n1',
        op: 'patch',
        data: null,
        createdAt: 1,
        seq: 1,
        attempts: 0,
        state: 'waiting',
        force: false,
        error: null,
      } as never),
    ).toThrow(ValidationError);
  });
  it('IRemoteChange: the constructor makes a valid value, and a damaged value is refused', () => {
    const value = createRemoteChange({ entityId: 'n1', op: 'upsert', data: { text: 'hi' } });
    expect(isRemoteChange(value)).toBe(true);
    expect(() => assertRemoteChange(value)).not.toThrow();
    expect(isRemoteChange({ entityId: 'n1', op: 'create' })).toBe(false);
    expect(() => assertRemoteChange({ entityId: 'n1', op: 'create' })).toThrow(ValidationError);
    expect(() => createRemoteChange({ entityId: 'n1', op: 'create' } as never)).toThrow(
      ValidationError,
    );
  });
});
