/**
 * @fileoverview
 * @summary The Crypto subsystem: commands for encryption, tags, signatures and digests, backed by the Crypto processor.
 * @description
 * Implements the subsystem `crypto` of docs/ARCHITECTURE.md §18.1. Each
 * command sends one {@linkcode TCryptoRequest} to the processor `crypto`, which
 * runs in a shared worker when it can, so every tab of the origin uses one key
 * store. The state shows the host, the key source, and if the keys persist.
 *
 * ```text
 *   ctx.dependency('crypto').commands.encrypt(text)
 *     --> processor 'crypto': shared --> dedicated --> virtual (failover)
 *     <-- 'v1.<keyId>.<iv>.<ciphertext>'
 *   ```
 *
 * @example
 * Registering Crypto
 * ```ts
 * const kernel = new Kernel([...centralized, createCrypto(), createStorage({ domain: 'shop' })], { router: queue.router });
 * ```
 *
 * @example
 * Encrypting a value
 * ```ts
 * const crypto = kernel.unit<ICryptoControl>('crypto').control!;
 * const token = await crypto.commands.encrypt('card ending 4242');
 * ```
 *
 * @author MathAid
 */

import {
  defineSubsystem,
  type ISubsystemDefinition,
  type IProcessorDef,
  withFeatures,
} from '@webkrnl/core';
import { IMPORTANCE, SCOPE, HOST_KIND, SUBSYSTEM_KIND } from '@webkrnl/core';

import {
  CRYPTO_ID,
  CRYPTO_KEYS_CHANGED,
  CRYPTO_PROCESSOR_ID,
  KEY_PURPOSE,
  KEY_SOURCE_KIND,
} from './crypto.const';
import { startDedicatedCryptoWorker, startSharedCryptoWorker } from './crypto.io';
import type {
  ICryptoOptions,
  ICryptoData,
  ICryptoControl,
  ICryptoConfig,
  TCryptoRequest,
  ICryptoStatus,
  IKeysChanged,
  THashAlgorithm,
  TKeyPurpose,
} from './crypto.types';
import { createCryptoProcessor } from './processor/processor';

/**
 * @summary Creates the Crypto subsystem.
 *
 * @description
 * Returns the subsystem definition (id {@linkcode CRYPTO_ID}, featurized, Tab
 * scope, no required dependency). Its processor runs in a shared worker by
 * default, so all tabs share one key store. When the shared worker is not
 * available, it falls back to a dedicated worker, then to the main thread.
 *
 * @example
 * Example 1: The default
 * ```ts
 * createCrypto();
 * ```
 *
 * @example
 * Example 2: Keys injected by the server
 * ```ts
 * createCrypto({ keys: { kind: 'material', encrypt: window.__KEYS__.encrypt } });
 * ```
 *
 * @param {ICryptoOptions} [options] Key source, hosts and database.
 * @returns {ISubsystemDefinition<ICryptoData, ICryptoControl>} The subsystem.
 *
 * @public
 */
export function createCrypto(
  options: ICryptoOptions = {},
): ISubsystemDefinition<ICryptoData, ICryptoControl, keyof ICryptoData, typeof CRYPTO_ID> {
  const source = options.keys ?? { kind: KEY_SOURCE_KIND.DEVICE };
  const config: ICryptoConfig = { source, database: options.database };
  const processor: IProcessorDef<TCryptoRequest, unknown> = {
    id: CRYPTO_PROCESSOR_ID,
    job: 'sink',
    hosts: options.hosts ?? [HOST_KIND.SHARED, HOST_KIND.DEDICATED, HOST_KIND.VIRTUAL],
    config,
    load: async () => createCryptoProcessor({ indexedDB: options.indexedDB }),
    shared: () => startSharedCryptoWorker(options.database ?? '__platform_crypto'),
    dedicated: startDedicatedCryptoWorker,
  };
  const readable = { readable: true } as const;

  return withFeatures(
    defineSubsystem({
      id: CRYPTO_ID,
      scope: SCOPE.TAB,
      kind: SUBSYSTEM_KIND.FEATURIZED,
      processors: [processor],
      state: {
        initial: {
          host: null,
          source: source.kind,
          persistent: false,
          keys: 0,
          active: null,
        } as ICryptoData,
        policy: {
          host: readable,
          source: readable,
          persistent: readable,
          keys: readable,
          active: readable,
        },
      },
      async init(ctx) {
        const handle = ctx.processor<TCryptoRequest, unknown>(CRYPTO_PROCESSOR_ID);
        const syncHost = () =>
          ctx.state.update((s) => void (s.host = handle.status.getSnapshot().host));
        const stop = handle.status.subscribe(syncHost);
        syncHost();
        const status = (await handle.call({ op: 'status' })) as ICryptoStatus;
        ctx.state.update((s) => {
          s.persistent = status.persistent;
          s.keys = status.keys;
          s.active = { ...status.active };
        });
        return stop;
      },
      control: (ctx) => {
        const call = <T>(request: TCryptoRequest) =>
          ctx.processor<TCryptoRequest, unknown>(CRYPTO_PROCESSOR_ID).call(request) as Promise<T>;
        const announce = (payload: IKeysChanged) =>
          void ctx.port
            .send({ eventId: CRYPTO_KEYS_CHANGED, payload, importance: IMPORTANCE.HIGH })
            .catch((error: unknown) => ctx.report(error));
        const refresh = async () => {
          const status = await call<ICryptoStatus>({ op: 'status' });
          ctx.state.update((s) => {
            s.keys = status.keys;
            s.active = { ...status.active };
          });
        };
        return {
          commands: {
            encrypt: (data: string) => call<string>({ op: KEY_PURPOSE.ENCRYPT, data }),
            decrypt: (token: string) => call<string>({ op: 'decrypt', token }),
            hmac: (data: string) => call<string>({ op: KEY_PURPOSE.HMAC, data }),
            verifyHmac: (data: string, tag: string) =>
              call<boolean>({ op: 'verify-hmac', data, tag }),
            sign: (data: string) => call<string>({ op: KEY_PURPOSE.SIGN, data }),
            verify: (data: string, signature: string) =>
              call<boolean>({ op: 'verify', data, signature }),
            publicKey: () => call<JsonWebKey & { kid: string }>({ op: 'public-key' }),
            hash: (data: string, algorithm?: THashAlgorithm) =>
              call<string>({ op: 'hash', data, algorithm }),
            async rotate(purpose: TKeyPurpose) {
              const id = await call<string>({ op: 'rotate', purpose });
              await refresh();
              announce({ change: 'rotated', purpose, keyId: id });
              return id;
            },
            async forget() {
              await call<void>({ op: 'forget' });
              await refresh();
              announce({ change: 'forgotten', purpose: null, keyId: null });
            },
          },
          views: { state: ctx.state.readable },
        };
      },
    }),
    options.features,
  );
}
