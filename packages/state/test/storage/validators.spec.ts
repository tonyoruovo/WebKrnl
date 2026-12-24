import { describe, expect, it } from 'vitest';

import {
  isBackendKind,
  isEvictionPolicy,
  isKeyCheck,
  isOPFSExecutionContext,
  isQuotaLevel,
  isQuotaRecoveryPolicy,
  isStateStoreKind,
  isStorageChangeOp,
  isTransactionOpKind,
  isTransactionStrength,
  isUnderlyingPlatform,
  isWebStorageKind,
} from '../../src/storage';

describe('the validators of the value lists', () => {
  const cases: [string, (value: unknown) => boolean, readonly string[], string][] = [
    ['isKeyCheck', isKeyCheck, ['match', 'mismatch', 'unchecked'], 'MATCH'],
    [
      'isUnderlyingPlatform',
      isUnderlyingPlatform,
      [
        'android',
        'ios',
        'win',
        'unix',
        'mac',
        'safari',
        'chrome',
        'edge',
        'firefox',
        'opera',
        'browser',
        'iot',
      ],
      'ANDROID',
    ],
    [
      'isBackendKind',
      isBackendKind,
      ['indexeddb', 'localstorage', 'sessionstorage', 'memory', 'opfs', 'cache'],
      'INDEXEDDB',
    ],
    [
      'isTransactionStrength',
      isTransactionStrength,
      ['serializable', 'compensating', 'best-effort'],
      'SERIALIZABLE',
    ],
    ['isEvictionPolicy', isEvictionPolicy, ['lru', 'lfu', 'fifo', 'user'], 'LRU'],
    ['isTransactionOpKind', isTransactionOpKind, ['write', 'delete', 'clear'], 'WRITE'],
    ['isOPFSExecutionContext', isOPFSExecutionContext, ['worker', 'main-thread'], 'WORKER'],
    ['isWebStorageKind', isWebStorageKind, ['localstorage', 'sessionstorage'], 'LOCALSTORAGE'],
    ['isQuotaRecoveryPolicy', isQuotaRecoveryPolicy, ['ttl-then-lru', 'none'], 'TTL-THEN-LRU'],
    ['isStorageChangeOp', isStorageChangeOp, ['set', 'delete', 'clear'], 'SET'],
    ['isStateStoreKind', isStateStoreKind, ['indexeddb', 'localstorage', 'memory'], 'INDEXEDDB'],
    ['isQuotaLevel', isQuotaLevel, ['warning', 'critical'], 'WARNING'],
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
