import { describe, expect, it } from 'vitest';

import {
  isCircuitStatus,
  isDependencyKind,
  isFailoverTrigger,
  isHostKind,
  isImportance,
  isLogLevel,
  isOneOf,
  isProcessorJob,
  isRelation,
  isSchedulerKind,
  isSignOutReason,
  isTaskPriority,
} from '../src';

describe('isOneOf', () => {
  it('accepts a value of the tuple and refuses any other value', () => {
    expect(isOneOf(['a', 'b'] as const, 'a')).toBe(true);
    expect(isOneOf(['a', 'b'] as const, 'c')).toBe(false);
    expect(isOneOf([1, Number.NaN] as const, Number.NaN)).toBe(true);
    expect(isOneOf(['a'] as const, undefined)).toBe(false);
  });
});

describe('the validators of the former enums', () => {
  const cases: [string, (value: unknown) => boolean, readonly string[]][] = [
    ['isImportance', isImportance, ['CRITICAL', 'HIGH', 'MEDIUM', 'LOW']],
    ['isLogLevel', isLogLevel, ['DEBUG', 'INFO', 'WARN', 'ERROR', 'FATAL']],
    [
      'isFailoverTrigger',
      isFailoverTrigger,
      ['unavailable', 'error', 'handshake-timeout', 'heartbeat-missed', 'budget'],
    ],
    ['isProcessorJob', isProcessorJob, ['sink', 'scheduler', 'notifier']],
    ['isHostKind', isHostKind, ['shared', 'dedicated', 'virtual']],
    ['isTaskPriority', isTaskPriority, ['user-blocking', 'user-visible', 'background']],
    ['isSchedulerKind', isSchedulerKind, ['postTask', 'message-channel', 'timeout']],
    ['isRelation', isRelation, ['same-page', 'same-tab', 'same-site', 'remote']],
    ['isDependencyKind', isDependencyKind, ['required', 'optional']],
    ['isSignOutReason', isSignOutReason, ['sign-out', 'user-changed']],
  ];

  it.each(cases)('%s accepts every known value', (_name, validate, values) => {
    for (const value of values) expect(validate(value)).toBe(true);
  });

  it.each(cases)(
    '%s refuses unknown values, other cases and other types',
    (_name, validate, values) => {
      expect(validate('unknown')).toBe(false);
      expect(
        validate(
          values[0]!.toUpperCase() === values[0]
            ? values[0]!.toLowerCase()
            : values[0]!.toUpperCase(),
        ),
      ).toBe(false);
      expect(validate(1)).toBe(false);
      expect(validate(null)).toBe(false);
    },
  );
});

describe('isCircuitStatus (CC-09 item 1.3)', () => {
  it('accepts the three lower-case statuses and refuses the old upper-case values', () => {
    for (const status of ['closed', 'open', 'half-open'])
      expect(isCircuitStatus(status)).toBe(true);
    for (const status of ['CLOSED', 'OPEN', 'HALF_OPEN', 'not-a-value'])
      expect(isCircuitStatus(status)).toBe(false);
  });
});
