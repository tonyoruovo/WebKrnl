import { ValidationError } from '@webkrnl/core';
import { describe, expect, it } from 'vitest';

import {
  assertConnectionChanged,
  assertFrame,
  assertRealtimeMessage,
  createConnectionChanged,
  createFrame,
  createRealtimeMessage,
  isConnectionChanged,
  isFrame,
  isRealtimeMessage,
} from '../../src/realtime';

describe('validators and constructors of the boundary types (M15)', () => {
  it('IFrame: the constructor makes a valid value, and a damaged value is refused', () => {
    const value = createFrame({ type: 'subscribe', topic: 'chat' });
    expect(isFrame(value)).toBe(true);
    expect(() => assertFrame(value)).not.toThrow();
    expect(isFrame({ type: 'join', topic: 'chat' })).toBe(false);
    expect(() => assertFrame({ type: 'join', topic: 'chat' })).toThrow(ValidationError);
    expect(() => createFrame({ type: 'join', topic: 'chat' } as never)).toThrow(ValidationError);
  });
  it('IRealtimeMessage: the constructor makes a valid value, and a damaged value is refused', () => {
    const value = createRealtimeMessage({ topic: 'chat', data: 'hi', receivedAt: 1 });
    expect(isRealtimeMessage(value)).toBe(true);
    expect(() => assertRealtimeMessage(value)).not.toThrow();
    expect(isRealtimeMessage({ topic: '', data: 'hi', receivedAt: 1 })).toBe(false);
    expect(() => assertRealtimeMessage({ topic: '', data: 'hi', receivedAt: 1 })).toThrow(
      ValidationError,
    );
    expect(() => createRealtimeMessage({ topic: '', data: 'hi', receivedAt: 1 } as never)).toThrow(
      ValidationError,
    );
  });
  it('IConnectionChanged: the constructor makes a valid value, and a damaged value is refused', () => {
    const value = createConnectionChanged({ from: 'connecting', to: 'open' });
    expect(isConnectionChanged(value)).toBe(true);
    expect(() => assertConnectionChanged(value)).not.toThrow();
    expect(isConnectionChanged({ from: 'connecting', to: 'online', attempts: 0 })).toBe(false);
    expect(() =>
      assertConnectionChanged({ from: 'connecting', to: 'online', attempts: 0 }),
    ).toThrow(ValidationError);
    expect(() =>
      createConnectionChanged({ from: 'connecting', to: 'online', attempts: 0 } as never),
    ).toThrow(ValidationError);
  });
});
