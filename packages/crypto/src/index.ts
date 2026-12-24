/**
 * @fileoverview
 * @module @webkrnl/crypto
 * @summary The public API of `@webkrnl/crypto`.
 * @description
 * Re-exports the Crypto subsystem ({@linkcode createCrypto}), its processor
 * module, its key store, and the encodings it uses (docs/ARCHITECTURE.md §18.1).
 *
 * ```text
 *   @webkrnl/crypto
 *   +-- createCrypto            the subsystem: id 'crypto', featurized, Tab scope
 *   +-- createCryptoProcessor   the processor module (shared worker, dedicated worker, main thread)
 *   +-- KeyStore                non-extractable keys, persisted in IndexedDB
 *   +-- TKeySource, IKeyMaterial  device keys, injected keys, fetched keys
 *   +-- cipher functions        encryptText, decryptText, hmacText, verifyHmacText (Storage uses them)
 *   +-- encodings               utf8, base64url, hex
 *   @webkrnl/crypto/worker     the worker entry that serves the processor
 *   ```
 *
 * @example
 * Registering Crypto with Storage
 * ```ts
 * import { createCrypto } from '@webkrnl/crypto';
 * import { createStorage } from '@webkrnl/storage';
 *
 * const kernel = new Kernel([...centralized, createCrypto(), createStorage({ domain: 'shop' })], { router: queue.router });
 * ```
 *
 * @example
 * Using it from another subsystem
 * ```ts
 * import type { ICryptoControl } from '@webkrnl/crypto';
 *
 * const token = await ctx.dependency<ICryptoControl>('crypto')?.commands.encrypt(secret);
 * ```
 *
 * @author MathAid
 */

export { decryptText, encryptText, hmacText, verifyHmacText } from './cipher';
export { CRYPTO_ID, CRYPTO_KEYS_CHANGED } from './crypto.const';
export {
  CryptoFormatError,
  CryptoProcessorError,
  KeyMaterialError,
  KeyStoreClosedError,
  KeyStoreUnsupportedError,
  UnknownKeyError,
} from './crypto.error';
export { createCrypto } from './crypto';
export type {
  ICryptoConfig,
  ICryptoControl,
  ICryptoData,
  ICryptoOptions,
  ICryptoProcessorOptions,
  TCryptoRequest,
  ICryptoStatus,
  THashAlgorithm,
  IKeyMaterial,
  TKeyPurpose,
  IKeyRecord,
  TKeySource,
  IKeysChanged,
  TKeyChange,
} from './crypto.types';
export { fromBase64Url, fromUtf8, toBase64Url, toHex, utf8 } from './encoding';
export { KeyStore } from './keys';
export { createCryptoProcessor } from './processor';
export {
  isKeyPurpose,
  isHashAlgorithm,
  isKeyChange,
  isKeysChanged,
  assertKeysChanged,
  isKeyMaterial,
  assertKeyMaterial,
  isKeyRecord,
  assertKeyRecord,
} from './crypto.schema';
export { createKeysChanged, createKeyMaterial, createKeyRecord } from './crypto.utils';
