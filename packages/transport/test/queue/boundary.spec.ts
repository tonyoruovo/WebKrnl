import { ValidationError, createEnvelope } from '@webkrnl/core';
import { describe, expect, it } from 'vitest';

import { assertDeadLetter, createDeadLetter, isDeadLetter } from '../../src/queue';

describe('validators and constructors of the boundary types (M15)', () => {
  it('IDeadLetter: the constructor makes a valid value, and a damaged value is refused', () => {
    const value = createDeadLetter({
      envelope: createEnvelope(
        { eventId: 'cart:checkout', payload: {} },
        { source: 'cart', scope: 'tab', ids: () => 'id-1', now: () => 1 },
      ),
      reason: 'undeliverable',
      failedAt: 2,
    });
    expect(isDeadLetter(value)).toBe(true);
    expect(() => assertDeadLetter(value)).not.toThrow();
    expect(isDeadLetter({ envelope: {}, reason: 'undeliverable', attempts: 0, failedAt: 2 })).toBe(
      false,
    );
    expect(() =>
      assertDeadLetter({ envelope: {}, reason: 'undeliverable', attempts: 0, failedAt: 2 }),
    ).toThrow(ValidationError);
    expect(() =>
      createDeadLetter({
        envelope: {},
        reason: 'undeliverable',
        attempts: 0,
        failedAt: 2,
      } as never),
    ).toThrow(ValidationError);
  });
});
