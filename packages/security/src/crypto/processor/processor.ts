/**
 * @fileoverview
 * @summary The Crypto processor: every cryptographic operation, run next to the keys.
 * @description
 * Implements the processor `crypto` of docs/ARCHITECTURE.md §18.1. The same
 * module runs in a shared worker, a dedicated worker or on the main thread.
 * `setup` opens the {@linkcode KeyStore} with the configuration of the
 * processor definition. `handle` runs one {@linkcode TCryptoRequest}.
 *
 * ```text
 *   encrypt  text  --> 'v1.<keyId>.<iv>.<ciphertext>'     AES-GCM 256, a new 12-byte IV each time
 *   decrypt  token --> text                                the key named in the token
 *   hmac     text  --> '<keyId>.<tag>'                     HMAC-SHA-256
 *   sign     text  --> '<keyId>.<signature>'               ECDSA P-256 with SHA-256
 *   verify-*  constant-time checks by SubtleCrypto
 *   hash     text  --> hex digest                          SHA-256, SHA-384 or SHA-512
 *   ```
 *
 * @example
 * The worker entry
 * ```ts
 * import { serveProcessor } from '@webkrnl/core/worker';
 * import { createCryptoProcessor } from '@webkrnl/security';
 *
 * serveProcessor(createCryptoProcessor());
 * ```
 *
 * @example
 * Calling it directly in a test
 * ```ts
 * const module = createCryptoProcessor({ indexedDB: new IDBFactory() });
 * await module.setup?.(scope, { source: { kind: 'device' } });
 * await module.handle({ op: 'encrypt', data: 'secret' }, scope);
 * ```
 *
 * @author MathAid
 */

import { defineProcessor, type IProcessorModule } from '@webkrnl/core';

import { encryptText, decryptText, hmacText, verifyHmacText } from '../cipher/cipher';
import { KEY_PURPOSE, KEY_SOURCE_KIND, HASH_ALGORITHM } from '../crypto.const';
import { CryptoFormatError, CryptoProcessorError } from '../crypto.error';
import { defaultIndexedDB } from '../crypto.io';
import type {
  ICryptoProcessorOptions,
  TCryptoRequest,
  ICryptoConfig,
  ICryptoStatus,
} from '../crypto.types';
import { utf8, toBase64Url, fromBase64Url, toHex } from '../encoding/encoding';
import { KeyStore } from '../keys/keys';

/**
 * @summary Splits `<keyId>.<value>` and returns both parts. @internal
 * @throws {CryptoFormatError} When a token, a tag or a signed value is not in the expected format.
 */
function split(text: string, what: string): [string, string] {
  const at = text.indexOf('.');
  if (at <= 0) throw new CryptoFormatError(`The ${what} is not in the "<keyId>.<value>" format.`);
  return [text.slice(0, at), text.slice(at + 1)];
}

/**
 * @summary Creates the Crypto processor module.
 *
 * @description
 * Each call makes a new module with its own key store. The worker entry
 * (`@webkrnl/security/crypto-worker`) and the virtual host each call it one time.
 *
 * @example
 * Example 1: The worker entry
 * ```ts
 * serveProcessor(createCryptoProcessor());
 * ```
 *
 * @example
 * Example 2: Keys in memory only
 * ```ts
 * createCryptoProcessor({ indexedDB: null });
 * ```
 *
 * @param {ICryptoProcessorOptions} [options] The IndexedDB factory.
 * @returns {IProcessorModule<TCryptoRequest, unknown>} The processor module.
 *
 * @public
 */
export function createCryptoProcessor(
  options: ICryptoProcessorOptions = {},
): IProcessorModule<TCryptoRequest, unknown> {
  let keys: KeyStore | null = null;
  let config: ICryptoConfig = { source: { kind: KEY_SOURCE_KIND.DEVICE } };
  const factory =
    options.indexedDB === null ? undefined : (options.indexedDB ?? defaultIndexedDB());

  /**
   * @throws {CryptoProcessorError} When the Crypto processor got a request that it cannot run: it is not set up, or the operation is unknown.
   */
  const store = () => {
    if (!keys) throw new CryptoProcessorError('The Crypto processor is not set up.');
    return keys;
  };
  return defineProcessor<TCryptoRequest, unknown>({
    async setup(_scope, value) {
      config = (value as ICryptoConfig | undefined) ?? { source: { kind: KEY_SOURCE_KIND.DEVICE } };
      keys = await KeyStore.open(config, factory);
    },

    async handle(request) {
      switch (request.op) {
        case 'encrypt':
          return encryptText(store(), request.data);
        case 'decrypt':
          return decryptText(store(), request.token);
        case 'hmac':
          return hmacText(store(), request.data);
        case 'verify-hmac':
          return verifyHmacText(store(), request.data, request.tag);
        case 'sign': {
          const { id, key } = store().active(KEY_PURPOSE.SIGN);
          const signature = await crypto.subtle.sign(
            { name: 'ECDSA', hash: HASH_ALGORITHM.SHA_256 },
            key,
            utf8(request.data),
          );
          return `${id}.${toBase64Url(new Uint8Array(signature))}`;
        }
        case 'verify': {
          const [id, signature] = split(request.signature, 'signature');
          const record = store().get(id);
          if (!record?.publicKey) return false;
          return crypto.subtle.verify(
            { name: 'ECDSA', hash: HASH_ALGORITHM.SHA_256 },
            record.publicKey,
            fromBase64Url(signature),
            utf8(request.data),
          );
        }
        case 'public-key': {
          const { id, publicKey } = store().active(KEY_PURPOSE.SIGN);
          const jwk = await crypto.subtle.exportKey('jwk', publicKey!);
          return { ...jwk, kid: id };
        }
        case 'hash': {
          const digest = await crypto.subtle.digest(
            request.algorithm ?? HASH_ALGORITHM.SHA_256,
            utf8(request.data),
          );
          return toHex(new Uint8Array(digest));
        }
        case 'rotate':
          return store().rotate(request.purpose);
        case 'forget':
          // Delete the keys, then start again with new ones (injected keys come back).
          await store().forget();
          keys = await KeyStore.open(config, factory);
          return undefined;
        case 'status': {
          const current = store();
          return {
            persistent: current.persistent,
            keys: current.records().length,
            active: {
              encrypt: current.active(KEY_PURPOSE.ENCRYPT).id,
              hmac: current.active(KEY_PURPOSE.HMAC).id,
              sign: current.active(KEY_PURPOSE.SIGN).id,
            },
          } satisfies ICryptoStatus;
        }
        default:
          throw new CryptoProcessorError(
            `Unknown Crypto operation "${(request as { op: string }).op}".`,
          );
      }
    },

    teardown() {
      keys?.clear();
      keys = null;
    },
  });
}
