import { describe, expect, it } from 'vitest';

import {
  CryptoFormatError,
  CryptoProcessorError,
  KeyMaterialError,
  KeyStoreClosedError,
  UnknownKeyError,
} from '../../src/crypto';

describe('the errors of Crypto', () => {
  it.each([
    ['CryptoFormatError', CryptoFormatError],
    ['CryptoProcessorError', CryptoProcessorError],
    ['KeyMaterialError', KeyMaterialError],
    ['KeyStoreClosedError', KeyStoreClosedError],
    ['UnknownKeyError', UnknownKeyError],
  ] as const)('%s is an Error with its own name', (name, ErrorClass) => {
    const error = new ErrorClass('message');
    expect(error).toBeInstanceOf(Error);
    expect(error.name).toBe(name);
    expect(error.message).toBe('message');
  });
});
