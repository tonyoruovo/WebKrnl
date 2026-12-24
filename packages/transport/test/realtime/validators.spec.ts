import { describe, expect, it } from 'vitest';

import {
  isFrameType,
  isPresenceStatus,
  isRealtimeStatus,
  isRealtimeTransport,
  isSocketAuth,
} from '../../src/realtime';

describe('the validators of the value lists', () => {
  const cases: [string, (value: unknown) => boolean, readonly string[], string][] = [
    [
      'isRealtimeStatus',
      isRealtimeStatus,
      ['connecting', 'open', 'closing', 'closed', 'reconnecting'],
      'CONNECTING',
    ],
    ['isRealtimeTransport', isRealtimeTransport, ['socket', 'http', 'none'], 'SOCKET'],
    [
      'isFrameType',
      isFrameType,
      ['subscribe', 'unsubscribe', 'publish', 'message', 'ping', 'pong', 'presence', 'auth', 'ack'],
      'SUBSCRIBE',
    ],
    ['isPresenceStatus', isPresenceStatus, ['online', 'away', 'offline'], 'ONLINE'],
    ['isSocketAuth', isSocketAuth, ['query', 'message'], 'QUERY'],
  ];

  it.each(cases)('%s accepts every known value', (_name, validate, values) => {
    for (const value of values) expect(validate(value)).toBe(true);
  });

  it.each(cases)(
    '%s refuses unknown values, other cases and other types',
    (_name, validate, _values, other) => {
      expect(validate('not-a-value')).toBe(false);
      expect(validate(other)).toBe(false);
      expect(validate(1)).toBe(false);
      expect(validate(null)).toBe(false);
    },
  );
});
