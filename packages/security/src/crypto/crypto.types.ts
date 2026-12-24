/**
 * @fileoverview
 * @summary The types of `@webkrnl/security`.
 * @author MathAid
 */

import type { IUnitDefinition, IView, THostKind } from '@webkrnl/core';

import type { KEY_PURPOSES, HASH_ALGORITHMS, KEY_CHANGES } from './crypto.const';

/**
 * @summary What happened to the keys: new keys replaced them, or they were deleted.
 * @public
 */
export type TKeyChange = (typeof KEY_CHANGES)[number];

/**
 * @summary The payload of {@linkcode CRYPTO_KEYS_CHANGED}.
 *
 * @example
 * Example 1: After a rotation
 * ```ts
 * // { change: 'rotated', purpose: 'encrypt', keyId: '3f9a1c2b7d4e5f60' }
 * ```
 *
 * @example
 * Example 2: Reacting in a subsystem
 * ```ts
 * receive: (packet) => { if ((packet.take() as IKeysChanged).change === 'forgotten') clearCache(); },
 * ```
 *
 * @public
 */
export interface IKeysChanged {
  /**
   * @summary What changed: a new active key, or all keys deleted.
   */
  readonly change: TKeyChange;
  /**
   * @summary The purpose of the new key, or `null` after `forget`.
   */
  readonly purpose: TKeyPurpose | null;
  /**
   * @summary The id of the new key, or `null` after `forget`.
   */
  readonly keyId: string | null;
}

/**
 * @summary Options for {@linkcode createCrypto}.
 *
 * @example
 * Example 1: Keys from the server
 * ```ts
 * createCrypto({ keys: { kind: 'fetch', url: '/api/storage-keys' } });
 * ```
 *
 * @example
 * Example 2: The main thread only, with keys in memory (tests)
 * ```ts
 * createCrypto({ hosts: ['virtual'], indexedDB: null });
 * ```
 *
 * @public
 */
export interface ICryptoOptions {
  /**
   * @summary Where the encryption and HMAC keys come from.
   * @description The default is `{ kind: 'device' }`: keys made on first use and kept in IndexedDB.
   */
  readonly keys?: TKeySource;
  /**
   * @summary The hosts to try, in order. The list must end with `virtual`.
   * @description The default is `['shared', 'dedicated', 'virtual']`.
   */
  readonly hosts?: readonly THostKind[];
  /**
   * @summary The name of the IndexedDB database that keeps the keys.
   * @description The default is `__platform_crypto`.
   */
  readonly database?: string;
  /**
   * @summary The IndexedDB factory for the virtual host.
   * @description The default is the global `indexedDB`. Pass `null` to keep
   * keys in memory. Worker hosts always use their own global `indexedDB`.
   */
  readonly indexedDB?: IDBFactory | null;
  /**
   * @summary Extra features of the subsystem (ARCHITECTURE §24.5).
   * @description A feature brings its own state, processors and features. It
   * cannot replace a built-in feature (`FeatureConflictError`). To switch a
   * built-in feature off, use the kernel option `disabled`.
   */
  readonly features?: readonly IUnitDefinition[];
}

/**
 * @summary The state of the Crypto subsystem.
 *
 * @example
 * Example 1: In a shared worker with device keys
 * ```ts
 * // { host: 'shared', source: 'device', persistent: true, keys: 3, active: { encrypt: 'a1…', … } }
 * ```
 *
 * @example
 * Example 2: Warning when keys do not persist
 * ```ts
 * if (state.getSnapshot().persistent === false) showWarning('Encrypted data is lost on reload.');
 * ```
 *
 * @public
 */
export interface ICryptoData {
  /**
   * @summary The host that runs the processor now, or `null` while it does not run.
   */
  host: THostKind | null;
  /**
   * @summary The kind of key source.
   */
  source: TKeySource['kind'];
  /**
   * @summary Tells if the keys are kept in IndexedDB.
   * @description When it is `false`, data that Crypto encrypted cannot be decrypted after a reload.
   */
  persistent: boolean;
  /**
   * @summary The number of keys, active and old.
   */
  keys: number;
  /**
   * @summary The id of the active key of each purpose, or `null` before the first status.
   */
  active: Record<TKeyPurpose, string> | null;
}

/**
 * @summary The control interface of the Crypto subsystem.
 *
 * @example
 * Example 1: Encrypting and decrypting
 * ```ts
 * const token = await commands.encrypt('secret');
 * await commands.decrypt(token); // 'secret'
 * ```
 *
 * @example
 * Example 2: Signing a request for the server
 * ```ts
 * const signature = await commands.sign(body);
 * await fetch('/api/orders', { method: 'POST', body, headers: { 'X-Signature': signature } });
 * ```
 *
 * @public
 */
export interface ICryptoControl {
  /**
   * @summary The commands of Crypto.
   */
  readonly commands: {
    /**
     * @summary Encrypts text with the active encryption key (AES-GCM 256).
     * @description Each call uses a new random IV, so the same text gives a
     * different token each time. The token names its key, so it decrypts after a rotation.
     * @example
     * Encrypting a value before it is stored
     * ```ts
     * const token = await commands.encrypt(JSON.stringify(profile));
     * ```
     * @param {string} data The text to encrypt.
     * @returns {Promise<string>} The token: `v1.<keyId>.<iv>.<ciphertext>`.
     */
    encrypt(data: string): Promise<string>;
    /**
     * @summary Decrypts a token from `encrypt`.
     * @example
     * Reading a stored value
     * ```ts
     * const profile = JSON.parse(await commands.decrypt(token));
     * ```
     * @param {string} token The token.
     * @returns {Promise<string>} The text.
     * @throws {UnknownKeyError} When the key of the token is not known, for example after `forget`.
     * @throws {CryptoFormatError} When the token is damaged.
     * @throws {DOMException} When the token was changed (WebCrypto refuses to decrypt it).
     */
    decrypt(token: string): Promise<string>;
    /**
     * @summary Computes an HMAC-SHA-256 tag, to detect changed data.
     * @example
     * Tagging a stored envelope
     * ```ts
     * const tag = await commands.hmac(payload);
     * ```
     * @param {string} data The text to tag.
     * @returns {Promise<string>} The tag: `<keyId>.<tag>`.
     */
    hmac(data: string): Promise<string>;
    /**
     * @summary Checks a tag from `hmac`. The check takes constant time.
     * @example
     * Refusing changed data
     * ```ts
     * if (!(await commands.verifyHmac(payload, tag))) throw new Error('The data was changed.');
     * ```
     * @param {string} data The text that was tagged.
     * @param {string} tag The tag.
     * @returns {Promise<boolean>} `true` when the tag matches.
     */
    verifyHmac(data: string, tag: string): Promise<boolean>;
    /**
     * @summary Signs text with the active ECDSA P-256 key of this device.
     * @example
     * Signing a payload
     * ```ts
     * const signature = await commands.sign(JSON.stringify(order));
     * ```
     * @param {string} data The text to sign.
     * @returns {Promise<string>} The signature: `<keyId>.<signature>`.
     */
    sign(data: string): Promise<string>;
    /**
     * @summary Checks a signature from `sign`.
     * @example
     * Checking a signed message
     * ```ts
     * const valid = await commands.verify(message, signature);
     * ```
     * @param {string} data The text that was signed.
     * @param {string} signature The signature.
     * @returns {Promise<boolean>} `true` when the signature matches.
     */
    verify(data: string, signature: string): Promise<boolean>;
    /**
     * @summary Returns the public key of the active signing key, as a JWK.
     * @description Send it to a server, so the server can check the signatures of this device.
     * The `kid` member is the key id in the signatures.
     * @example
     * Registering the device with the server
     * ```ts
     * await fetch('/api/devices', { method: 'POST', body: JSON.stringify(await commands.publicKey()) });
     * ```
     * @returns {Promise<JsonWebKey & { kid: string }>} The public key.
     */
    publicKey(): Promise<JsonWebKey & { kid: string }>;
    /**
     * @summary Computes a digest of text.
     * @example
     * A cache key for a large query
     * ```ts
     * const key = await commands.hash(JSON.stringify(query));
     * ```
     * @param {string} data The text to hash.
     * @param {THashAlgorithm} [algorithm='SHA-256'] The algorithm.
     * @returns {Promise<string>} The digest, as hex.
     */
    hash(data: string, algorithm?: THashAlgorithm): Promise<string>;
    /**
     * @summary Makes a new active key for a purpose. Old keys still decrypt and verify.
     * @example
     * Rotating the encryption key every quarter
     * ```ts
     * await commands.rotate('encrypt');
     * ```
     * @param {TKeyPurpose} purpose The purpose.
     * @returns {Promise<string>} The id of the new key.
     */
    rotate(purpose: TKeyPurpose): Promise<string>;
    /**
     * @summary Deletes every key, then makes new keys. Data that the old keys encrypted can never be read again.
     * @description Use it for an erase request (crypto-shredding). Crypto then
     * works with new device keys. With the `material` or `fetch` source, the
     * injected keys come back, so `forget` only deletes the device keys (signing, and HMAC without material).
     * @example
     * Erasing the data of a user who closes the account
     * ```ts
     * await commands.forget();
     * ```
     * @returns {Promise<void>} Resolves when the keys are deleted.
     */
    forget(): Promise<void>;
  };
  /**
   * @summary The views of Crypto.
   */
  readonly views: {
    /**
     * @summary The state of Crypto: host, key source, persistence and keys.
     */
    readonly state: IView<ICryptoData>;
  };
}

/**
 * @summary What a key is for.
 * @public
 */
export type TKeyPurpose = (typeof KEY_PURPOSES)[number];

/**
 * @summary The raw key material that an app gives to Crypto, as base64 text.
 *
 * @description
 * `encrypt` is a 32-byte AES-256 key. `hmac` is an HMAC-SHA-256 key of any
 * length. Without it, Crypto makes a device HMAC key. `previousEncrypt`
 * lists older encryption keys, so data that they encrypted still decrypts
 * after a server rotates the key.
 *
 * @example
 * Example 1: One key
 * ```ts
 * const material: IKeyMaterial = { encrypt: 'q83vEjRWeJCrze8SNFZ4kKvN7xI0VniQq83vEjRWeJA=' };
 * ```
 *
 * @example
 * Example 2: After a rotation on the server
 * ```ts
 * const material: IKeyMaterial = { encrypt: newKey, hmac: tagKey, previousEncrypt: [oldKey] };
 * ```
 *
 * @public
 */
export interface IKeyMaterial {
  /**
   * @summary The active AES-256 key: 32 bytes, as base64 or base64url text.
   */
  readonly encrypt: string;
  /**
   * @summary The HMAC-SHA-256 key, as base64 or base64url text.
   * @description Without it, Crypto makes a device key for HMAC tags.
   */
  readonly hmac?: string;
  /**
   * @summary Older AES-256 keys that still decrypt, as base64 or base64url text.
   */
  readonly previousEncrypt?: readonly string[];
}

/**
 * @summary Where Crypto gets its encryption and HMAC keys.
 *
 * @description
 * - `device` (the default): Crypto makes the keys on first use and keeps them in IndexedDB.
 * - `material`: the app injects the keys, for example from its server-rendered config.
 * - `fetch`: Crypto gets the keys at boot from `url`, which returns {@linkcode IKeyMaterial} as JSON.
 *
 * @example
 * Example 1: Keys bound to this browser
 * ```ts
 * const source: TKeySource = { kind: 'device' };
 * ```
 *
 * @example
 * Example 2: Keys from the server
 * ```ts
 * const source: TKeySource = { kind: 'fetch', url: '/api/keys', headers: { 'X-CSRF': token } };
 * ```
 *
 * @public
 */
export type TKeySource =
  | {
      /**
       * @summary Makes the keys on first use and keeps them in IndexedDB.
       */
      readonly kind: 'device';
    }
  | ({
      /**
       * @summary Uses keys that the app injects.
       */
      readonly kind: 'material';
    } & IKeyMaterial)
  | {
      /**
       * @summary Gets the keys from a URL at boot.
       */
      readonly kind: 'fetch';
      /**
       * @summary The URL that returns the key material as JSON.
       */
      readonly url: string;
      /**
       * @summary Extra request headers, for example for authentication.
       */
      readonly headers?: Readonly<Record<string, string>>;
    };

/**
 * @summary The configuration of the Crypto processor.
 *
 * @example
 * Example 1: The default
 * ```ts
 * const config: ICryptoConfig = { source: { kind: 'device' }, database: '__platform_crypto' };
 * ```
 *
 * @example
 * Example 2: A separate database for tests
 * ```ts
 * const config: ICryptoConfig = { source: { kind: 'device' }, database: 'crypto-test' };
 * ```
 *
 * @public
 */
export interface ICryptoConfig {
  /**
   * @summary Where the encryption and HMAC keys come from.
   */
  readonly source: TKeySource;
  /**
   * @summary The name of the IndexedDB database that keeps the keys.
   * @description The default is `__platform_crypto`.
   */
  readonly database?: string;
}

/**
 * @summary One key in the store.
 *
 * @example
 * Example 1: An encryption key
 * ```ts
 * // { id: '3f9a1c2b7d4e5f60', purpose: 'encrypt', key: CryptoKey, createdAt: 1700000000000, active: true }
 * ```
 *
 * @example
 * Example 2: Finding the active signing key
 * ```ts
 * const record = keys.records().find((r) => r.purpose === 'sign' && r.active);
 * ```
 *
 * @public
 */
export interface IKeyRecord {
  /**
   * @summary The id of the key. Tokens, tags and signatures carry it.
   */
  readonly id: string;
  /**
   * @summary What the key is for.
   */
  readonly purpose: TKeyPurpose;
  /**
   * @summary The key. It is not extractable.
   * @description For `sign`, it is the private key.
   */
  readonly key: CryptoKey;
  /**
   * @summary The public key of a `sign` key pair. It is extractable.
   */
  readonly publicKey?: CryptoKey;
  /**
   * @summary The time when the key was made or imported, in Unix milliseconds.
   */
  readonly createdAt: number;
  /**
   * @summary Tells if this is the key that new operations use.
   * @description Each purpose has one active key. Inactive keys only decrypt and verify.
   */
  active: boolean;
  /**
   * @summary Tells if the key is kept in IndexedDB.
   * @description Injected and fetched keys are not kept: the app gives them again at each boot.
   */
  readonly persisted: boolean;
}

/**
 * @summary The digest algorithms of `hash`.
 * @public
 */
export type THashAlgorithm = (typeof HASH_ALGORITHMS)[number];

/**
 * @summary One request to the Crypto processor.
 *
 * @example
 * Example 1: Encrypting
 * ```ts
 * const request: TCryptoRequest = { op: 'encrypt', data: 'card ending 4242' };
 * ```
 *
 * @example
 * Example 2: Verifying a tag
 * ```ts
 * const request: TCryptoRequest = { op: 'verify-hmac', data: payload, tag };
 * ```
 *
 * @public
 */
export type TCryptoRequest =
  | {
      /** @summary Encrypts `data` with the active encryption key. */
      readonly op: 'encrypt';
      /** @summary The text to encrypt. */
      readonly data: string;
    }
  | {
      /** @summary Decrypts a token from `encrypt`. */
      readonly op: 'decrypt';
      /** @summary The token. */
      readonly token: string;
    }
  | {
      /** @summary Computes an HMAC tag with the active HMAC key. */
      readonly op: 'hmac';
      /** @summary The text to tag. */
      readonly data: string;
    }
  | {
      /** @summary Checks an HMAC tag. */
      readonly op: 'verify-hmac';
      /** @summary The text that was tagged. */
      readonly data: string;
      /** @summary The tag from `hmac`. */
      readonly tag: string;
    }
  | {
      /** @summary Signs `data` with the active signing key. */
      readonly op: 'sign';
      /** @summary The text to sign. */
      readonly data: string;
    }
  | {
      /** @summary Checks a signature. */
      readonly op: 'verify';
      /** @summary The text that was signed. */
      readonly data: string;
      /** @summary The signature from `sign`. */
      readonly signature: string;
    }
  | {
      /** @summary Returns the public key of the active signing key as a JWK. */
      readonly op: 'public-key';
    }
  | {
      /** @summary Computes a digest. */
      readonly op: 'hash';
      /** @summary The text to hash. */
      readonly data: string;
      /** @summary The algorithm. The default is `SHA-256`. */
      readonly algorithm?: THashAlgorithm;
    }
  | {
      /** @summary Makes a new active key for a purpose. */
      readonly op: 'rotate';
      /** @summary The purpose of the new key. */
      readonly purpose: TKeyPurpose;
    }
  | {
      /** @summary Deletes every persisted key, then makes new keys. */
      readonly op: 'forget';
    }
  | {
      /** @summary Returns the status of the key store. */
      readonly op: 'status';
    };

/**
 * @summary The status of the key store of the processor.
 *
 * @example
 * Example 1: A device key store
 * ```ts
 * // { persistent: true, keys: 3, active: { encrypt: 'a1…', hmac: 'b2…', sign: 'c3…' } }
 * ```
 *
 * @example
 * Example 2: Warning about data that does not survive a reload
 * ```ts
 * if (!status.persistent) console.warn('Encrypted data will not survive a reload.');
 * ```
 *
 * @public
 */
export interface ICryptoStatus {
  /**
   * @summary Tells if the keys are kept in IndexedDB.
   */
  readonly persistent: boolean;
  /**
   * @summary The number of keys, active and old.
   */
  readonly keys: number;
  /**
   * @summary The id of the active key of each purpose.
   */
  readonly active: Readonly<Record<TKeyPurpose, string>>;
}

/**
 * @summary Options for {@linkcode createCryptoProcessor}.
 * @public
 */
export interface ICryptoProcessorOptions {
  /**
   * @summary The IndexedDB factory that keeps the keys.
   * @description The default is the global `indexedDB`. Pass `null` to keep keys in memory only.
   * Tests pass `new IDBFactory()` from `fake-indexeddb`.
   */
  readonly indexedDB?: IDBFactory | null;
}
