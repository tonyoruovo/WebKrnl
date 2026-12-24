import { namedValues } from '@webkrnl/core';

/**
 * @fileoverview
 * @summary The constants of `@webkrnl/security`.
 * @author MathAid
 */

/**
 * @summary The id the Crypto subsystem registers under.
 * @constant {'crypto'}
 * @public
 */
export const CRYPTO_ID = 'crypto';

/**
 * @summary The event that Crypto broadcasts after `rotate` or `forget`, with a {@linkcode IKeysChanged} payload.
 * @description Storage listens to it and reloads the keys of its coordinator.
 * @constant {'crypto:keys-changed'}
 * @public
 */
export const CRYPTO_KEYS_CHANGED = 'crypto:keys-changed';

/** @summary The default IndexedDB database of the keys. @internal */
export const DEFAULT_DATABASE = '__platform_crypto';

/** @summary The algorithms of each purpose, for generation and import. @internal */
export const ALGORITHMS = Object.freeze({
  encrypt: Object.freeze({ name: 'AES-GCM', length: 256 } as const),
  hmac: Object.freeze({ name: 'HMAC', hash: 'SHA-256' } as const),
  sign: Object.freeze({ name: 'ECDSA', namedCurve: 'P-256' } as const),
});

/**
 * @summary Every key purpose.
 * @description The values of {@linkcode TKeyPurpose}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isKeyPurpose} to test a value.
 * @constant
 * @internal
 */
export const KEY_PURPOSES = Object.freeze(['encrypt', 'hmac', 'sign'] as const);

/**
 * @summary The values of `KEY_PURPOSES`, by name (C-06).
 * @description Code reads a value by its name, for example `KEY_PURPOSE.ENCRYPT`,
 * in place of the string. The object is frozen.
 * @constant
 * @internal
 */
export const KEY_PURPOSE = namedValues(KEY_PURPOSES);

/**
 * @summary Every hash algorithm.
 * @description The values of {@linkcode THashAlgorithm}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isHashAlgorithm} to test a value.
 * @constant
 * @internal
 */
export const HASH_ALGORITHMS = Object.freeze(['SHA-256', 'SHA-384', 'SHA-512'] as const);

/**
 * @summary The values of `HASH_ALGORITHMS`, by name (C-06).
 * @description Code reads a value by its name, for example `HASH_ALGORITHM.SHA_256`,
 * in place of the string. The object is frozen.
 * @constant
 * @internal
 */
export const HASH_ALGORITHM = namedValues(HASH_ALGORITHMS);

/**
 * @summary Every key change.
 * @description The values of {@linkcode TKeyChange}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isKeyChange} to test a value.
 * @constant
 * @internal
 */
export const KEY_CHANGES = Object.freeze(['rotated', 'forgotten'] as const);

/**
 * @summary The id of the Crypto processor, which holds the keys in a worker.
 * @constant
 * @internal
 */
export const CRYPTO_PROCESSOR_ID = 'crypto';

/**
 * @summary The kinds of key source, by name (C-06): the `kind` of a `TKeySource`.
 * @constant
 * @internal
 */
export const KEY_SOURCE_KIND = namedValues(['device', 'material', 'fetch'] as const);

/**
 * @summary The Web Crypto key usages that Crypto asks for, by name (C-06).
 * @description The `keyUsages` argument of `crypto.subtle.generateKey` and `importKey`.
 * @constant
 * @internal
 */
export const KEY_USAGE = namedValues(['encrypt', 'decrypt', 'sign', 'verify'] as const);

/**
 * @summary The name of the IndexedDB object store that keeps the keys.
 * @constant
 * @internal
 */
export const KEY_STORE = 'keys';

/**
 * @summary The id of the test record that the key store writes to check that it can store a `CryptoKey`.
 * @description The transaction of the check is aborted, so the record is never saved (CC-37).
 * @constant
 * @internal
 */
export const KEY_STORE_CHECK_ID = '__key-store-check__';
