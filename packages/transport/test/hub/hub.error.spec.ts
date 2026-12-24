import { describe, expect, it } from 'vitest';

import { HubClientClosedError, HubConfigError, HubScopeError } from '../../src/hub';

describe('the errors of the hub', () => {
  it('keep the built-in base classes, with their own names', () => {
    expect(new HubClientClosedError().message).toBe('The Window client is closed.');
    expect(new HubScopeError()).toBeInstanceOf(TypeError);
    expect(new HubScopeError().name).toBe('HubScopeError');
    expect(new HubConfigError('x')).toBeInstanceOf(RangeError);
    expect(new HubConfigError('x').name).toBe('HubConfigError');
  });
});
