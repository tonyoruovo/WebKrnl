import { describe, expect, it } from 'vitest';

import { AuthElevationUnavailableError, AuthNotSignedInError } from '../../src/auth';

describe('the errors of elevate', () => {
  it('have a name and a message, and are Errors', () => {
    const notSignedIn = new AuthNotSignedInError();
    expect(notSignedIn).toBeInstanceOf(Error);
    expect(notSignedIn.name).toBe('AuthNotSignedInError');
    expect(notSignedIn.message).toBe('[auth] No user is signed in.');
    const unavailable = new AuthElevationUnavailableError();
    expect(unavailable.name).toBe('AuthElevationUnavailableError');
    expect(unavailable.message).toBe('[auth] The app gave no elevate handler.');
  });
});
