/**
 * @fileoverview
 * @summary The constants of `@webkrnl/crypto`.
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
 * @summary Every hash algorithm.
 * @description The values of {@linkcode THashAlgorithm}, in a fixed order. The tuple is frozen.
 * It is not exported from the package. Use {@linkcode isHashAlgorithm} to test a value.
 * @constant
 * @internal
 */
export const HASH_ALGORITHMS = Object.freeze(['SHA-256', 'SHA-384', 'SHA-512'] as const);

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
