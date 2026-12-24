import { ValidationError } from '@webkrnl/core';
import { describe, expect, it } from 'vitest';

import {
  assertWindowCookie,
  createWindowCookie,
  isWindowCookie,
  assertHubMessage,
} from '../../src/hub';

describe('validators and constructors of the boundary types (M15)', () => {
  it('IWindowCookie: the constructor makes a valid value, and a damaged value is refused', () => {
    const value = createWindowCookie({
      windowId: 'w1',
      partitionId: 'p1',
      origin: 'https://shop.example',
    });
    expect(isWindowCookie(value)).toBe(true);
    expect(() => assertWindowCookie(value)).not.toThrow();
    expect(
      isWindowCookie({
        windowId: 'w1',
        partitionId: 'p1',
        origin: 'https://shop.example',
        hub: 'open',
      }),
    ).toBe(false);
    expect(() =>
      assertWindowCookie({
        windowId: 'w1',
        partitionId: 'p1',
        origin: 'https://shop.example',
        hub: 'open',
      }),
    ).toThrow(ValidationError);
    expect(() =>
      createWindowCookie({
        windowId: 'w1',
        partitionId: 'p1',
        origin: 'https://shop.example',
        hub: 'open',
      } as never),
    ).toThrow(ValidationError);
  });

  it('THubMessage: assertHubMessage refuses foreign traffic', () => {
    expect(() => assertHubMessage({ type: 'hello' })).toThrow(ValidationError);
  });
});
