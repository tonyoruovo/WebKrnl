import { describe, expect, it } from 'vitest';

import {
  isChangeOp,
  isChangeState,
  isConflictChoice,
  isConflictStrategy,
  isRemoteChangeOp,
  isSyncStatus,
} from '../../src/sync';

describe('the validators of the value lists', () => {
  const cases: [string, (value: unknown) => boolean, readonly string[], string][] = [
    ['isChangeOp', isChangeOp, ['create', 'update', 'delete'], 'CREATE'],
    ['isChangeState', isChangeState, ['waiting', 'failed', 'conflict'], 'WAITING'],
    [
      'isConflictStrategy',
      isConflictStrategy,
      ['server-wins', 'client-wins', 'merge', 'manual'],
      'SERVER-WINS',
    ],
    ['isSyncStatus', isSyncStatus, ['IDLE', 'SYNCING', 'OFFLINE', 'PAUSED', 'ERROR'], 'idle'],
    ['isRemoteChangeOp', isRemoteChangeOp, ['upsert', 'delete'], 'UPSERT'],
    ['isConflictChoice', isConflictChoice, ['local', 'remote'], 'LOCAL'],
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
