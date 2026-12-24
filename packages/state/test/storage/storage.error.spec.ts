import { describe, expect, it } from 'vitest';

import {
  BackendNotReadyError,
  buildCanonicalKey,
  CanonicalKeyError,
  MemoryBackend,
  StorageValueError,
} from '../../src/storage';

describe('the typed errors of Storage', () => {
  it('a backend used before initialize throws BackendNotReadyError', async () => {
    const backend = new MemoryBackend();
    await expect(backend.read('a:b:1:c:d' as never)).rejects.toThrow(BackendNotReadyError);
  });

  it('an empty segment of a canonical key throws CanonicalKeyError', () => {
    expect(() =>
      buildCanonicalKey({
        domain: '',
        platform: 'web',
        platformVersion: 1,
        callingModule: 'notes',
        actualKey: 'n1',
      } as never),
    ).toThrow(CanonicalKeyError);
  });

  it('StorageValueError is a TypeError', () => {
    expect(new StorageValueError('x')).toBeInstanceOf(TypeError);
    expect(new StorageValueError('x').name).toBe('StorageValueError');
  });
});
