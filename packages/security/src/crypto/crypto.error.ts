/**
 * @fileoverview
 * @summary The errors of `@webkrnl/security`.
 * @author MathAid
 */

/**
 * @summary A token or tag names a key that the key store does not have.
 * @description It happens after `forget`, or with data from another device.
 * @example
 * Telling a lost key from a changed token
 * ```ts
 * try { await decryptText(keys, token); } catch (error) { if (error instanceof UnknownKeyError) eraseIt(); }
 * ```
 * @public
 */
export class UnknownKeyError extends Error {
  /**
   * @summary The name of the error: `UnknownKeyError`.
   */
  override readonly name = 'UnknownKeyError';
}

/**
 * @summary A token, a tag or a signed value is not in the expected format.
 * @example
 * Example 1: A token without its parts
 * ```ts
 * await decryptText(keys, 'hello'); // throws CryptoFormatError
 * ```
 * @public
 */
export class CryptoFormatError extends Error {
  /**
   * @summary The name of the error class: `'CryptoFormatError'`.
   */
  override readonly name = 'CryptoFormatError';
}

/**
 * @summary The key store was cleared, so it has no active key.
 * @example
 * Example 1: After `forget`
 * ```ts
 * await commands.forget(); await commands.encrypt('x'); // throws KeyStoreClosedError
 * ```
 * @public
 */
export class KeyStoreClosedError extends Error {
  /**
   * @summary The name of the error class: `'KeyStoreClosedError'`.
   */
  override readonly name = 'KeyStoreClosedError';
}

/**
 * @summary Key material from the app or from the key URL is not valid, or the key request failed.
 * @example
 * Example 1: Key material of the wrong length
 * ```ts
 * createCrypto({ keys: { encrypt: shortKey } }); // KeyMaterialError on setup
 * ```
 * @public
 */
export class KeyMaterialError extends Error {
  /**
   * @summary The name of the error class: `'KeyMaterialError'`.
   */
  override readonly name = 'KeyMaterialError';
}

/**
 * @summary The Crypto processor got a request that it cannot run: it is not set up, or the operation is unknown.
 * @example
 * Example 1: A request before setup
 * ```ts
 * await processor.handle({ op: 'encrypt', text: 'x' }); // throws CryptoProcessorError
 * ```
 * @public
 */
export class CryptoProcessorError extends Error {
  /**
   * @summary The name of the error class: `'CryptoProcessorError'`.
   */
  override readonly name = 'CryptoProcessorError';
}

/**
 * @summary This scope cannot store a `CryptoKey` in IndexedDB, so the key store cannot open here.
 * @description WebKit cannot store a `CryptoKey` from a shared worker. There, a write of a key
 * fails, and a read of a stored key never ends. `KeyStore.open` checks first and throws this
 * error at once, so the host of the processor fails over to the next host (CC-37).
 * @example
 * Example 1: The processor host fails over
 * ```ts
 * await KeyStore.open(config, self.indexedDB); // throws KeyStoreUnsupportedError in a WebKit shared worker
 * ```
 * @public
 */
export class KeyStoreUnsupportedError extends Error {
  /**
   * @summary The name of the error class: `'KeyStoreUnsupportedError'`.
   */
  override readonly name = 'KeyStoreUnsupportedError';
}
