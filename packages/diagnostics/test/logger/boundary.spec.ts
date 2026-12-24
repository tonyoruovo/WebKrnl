import { ValidationError } from '@webkrnl/core';
import { describe, expect, it } from 'vitest';

import {
  assertLogEntry,
  assertTraceRecord,
  createLogEntry,
  createTraceRecord,
  isLogEntry,
  isTraceRecord,
} from '../../src/logger';

describe('validators and constructors of the boundary types (M15)', () => {
  it('ILogEntry: the constructor makes a valid value, and a damaged value is refused', () => {
    const value = createLogEntry({
      id: 'e1',
      level: 'WARN',
      message: 'Quota low',
      subsystemId: 'storage',
      timestamp: 1,
      sessionId: 's1',
    });
    expect(isLogEntry(value)).toBe(true);
    expect(() => assertLogEntry(value)).not.toThrow();
    expect(
      isLogEntry({
        id: 'e1',
        level: 'LOUD',
        message: '',
        subsystemId: 'x',
        timestamp: 1,
        sessionId: 's1',
      }),
    ).toBe(false);
    expect(() =>
      assertLogEntry({
        id: 'e1',
        level: 'LOUD',
        message: '',
        subsystemId: 'x',
        timestamp: 1,
        sessionId: 's1',
      }),
    ).toThrow(ValidationError);
    expect(() =>
      createLogEntry({
        id: 'e1',
        level: 'LOUD',
        message: '',
        subsystemId: 'x',
        timestamp: 1,
        sessionId: 's1',
      } as never),
    ).toThrow(ValidationError);
  });
  it('ITraceRecord: the constructor makes a valid value, and a damaged value is refused', () => {
    const value = createTraceRecord({
      kind: 'packet',
      messageId: 'm1',
      traceId: 't1',
      eventId: 'auth:changed',
      source: 'auth',
      outcome: 'delivered',
      timestamp: 1,
    });
    expect(isTraceRecord(value)).toBe(true);
    expect(() => assertTraceRecord(value)).not.toThrow();
    expect(isTraceRecord({ kind: 'packet', messageId: 'm1' })).toBe(false);
    expect(() => assertTraceRecord({ kind: 'packet', messageId: 'm1' })).toThrow(ValidationError);
    expect(() => createTraceRecord({ kind: 'packet', messageId: 'm1' } as never)).toThrow(
      ValidationError,
    );
  });
});
