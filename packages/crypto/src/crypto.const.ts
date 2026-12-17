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
export const ALGORITHMS = {
  encrypt: { name: 'AES-GCM', length: 256 } as const,
  hmac: { name: 'HMAC', hash: 'SHA-256' } as const,
  sign: { name: 'ECDSA', namedCurve: 'P-256' } as const,
};
