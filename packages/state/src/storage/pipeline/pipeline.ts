/**
 * @fileoverview
 * @summary The Storage pipeline: a value to an envelope on a write, and an envelope to a value on a read.
 *
 * @description
 * The coordinator runs these functions, in the realm of its host
 * (docs/ARCHITECTURE.md §18.2). The functions of a collection come as portable
 * functions, so they run in the worker too.
 *
 * ```text
 *   encode: value --serialize--> text --compress?--> gzip --encrypt?--> token --> payload '<flags>:<data>'
 *                                                                     HMAC tag of the payload --> envelope.integrity
 *   decode: envelope --verify tag--> payload --decrypt--> --decompress--> text --deserialize--> value
 *           --> migrate from envelope.schema_version up to the version of the collection
 *   ```
 *
 * The flags of the payload (`z` compressed, `e` encrypted) tell a read what to
 * undo. A collection can therefore turn on compression or encryption later:
 * old entries still read.
 *
 * @example
 * A round trip
 * ```ts
 * const envelope = await encode({ total: 3 }, spec, keys);
 * const { value } = await decode(envelope, spec, keys); // { total: 3 }
 * ```
 *
 * @author MathAid
 */

import {
  toBase64Url,
  encryptText,
  hmacText,
  verifyHmacText,
  decryptText,
  fromBase64Url,
  type KeyStore,
} from '@webkrnl/security';

import { BACKEND_KIND, PAYLOAD_FLAG } from '../storage.const';
import { CorruptEntryError, StorageSetupError, StorageValueError } from '../storage.error';
import type { ICollectionSpec, TBackendKind, IStorageEnvelope, IDecoded } from '../storage.types';

async function pipe(bytes: Uint8Array, stream: CompressionStream | DecompressionStream) {
  const out = new Blob([bytes as BlobPart]).stream().pipeThrough(stream);
  return new Uint8Array(await new Response(out).arrayBuffer());
}

/**
 * @summary Turns a value into an envelope: serialize, compress, encrypt and tag.
 * @example
 * Encoding
 * ```ts
 * const envelope = await encode({ total: 3 }, spec, keys, { backend: 'indexeddb' });
 * ```
 * @param {unknown} value The value.
 * @param {ICollectionSpec} spec The collection.
 * @param {KeyStore | null} keys The key store. An encrypted collection needs it.
 * @param {object} [options] The time to live, the weight and the backend of this write.
 * @returns {Promise<IStorageEnvelope<string>>} The envelope.
 * @throws {StorageSetupError} When the collection encrypts and there are no keys.
 * @throws {StorageValueError} When the value does not serialize to text. It extends `TypeError`.
 * @public
 */
export async function encode(
  value: unknown,
  spec: ICollectionSpec,
  keys: KeyStore | null,
  options: { ttl?: number | null; weight?: number; backend?: TBackendKind } = {},
): Promise<IStorageEnvelope<string>> {
  const text = spec.serialize ? spec.serialize(value) : JSON.stringify(value);
  if (typeof text !== 'string') {
    throw new StorageValueError(
      `[storage] The value for "${spec.name}" does not serialize to text.`,
    );
  }
  let flags = '';
  let data = text;
  if (spec.compress) {
    flags += 'z';
    data = toBase64Url(await pipe(new TextEncoder().encode(data), new CompressionStream('gzip')));
  }
  if (spec.encrypt) {
    if (!keys)
      throw new StorageSetupError(
        `[storage] "${spec.name}" is encrypted, but no keys are available.`,
      );
    flags += PAYLOAD_FLAG.ENCRYPTED;
    data = await encryptText(keys, data);
  }
  const payload = `${flags}:${data}`;
  const now = Date.now();
  const ttl = options.ttl === undefined ? spec.ttl : options.ttl;
  return {
    payload,
    schema_version: spec.version,
    written_at: now,
    expires_at: ttl === null ? null : now + ttl,
    weight: options.weight ?? spec.weight,
    backend: options.backend ?? BACKEND_KIND.MEMORY,
    ...(spec.encrypt && keys ? { integrity: await hmacText(keys, payload) } : {}),
  };
}

/**
 * @summary Turns an envelope back into a value: verify, decrypt, decompress, parse and migrate.
 * @example
 * Decoding
 * ```ts
 * const { value, migrated } = await decode(envelope, spec, keys);
 * ```
 * @param {IStorageEnvelope<unknown>} envelope The envelope.
 * @param {ICollectionSpec} spec The collection.
 * @param {KeyStore | null} keys The key store. An encrypted entry needs it.
 * @returns {Promise<IDecoded>} The value, and whether it was migrated.
 * @throws {CorruptEntryError} When the tag is wrong, or the entry does not decrypt, decompress or parse.
 * @throws {Error} When a migration step throws.
 * @public
 */
export async function decode(
  envelope: IStorageEnvelope<unknown>,
  spec: ICollectionSpec,
  keys: KeyStore | null,
): Promise<IDecoded> {
  const payload = envelope.payload;
  if (typeof payload !== 'string') throw new CorruptEntryError('The payload is not text.');
  const at = payload.indexOf(':');
  if (at < 0) throw new CorruptEntryError('The payload has no flags.');
  const flags = payload.slice(0, at);
  let data = payload.slice(at + 1);

  if (flags.includes(PAYLOAD_FLAG.ENCRYPTED)) {
    if (!keys)
      throw new StorageSetupError(
        `[storage] An entry of "${spec.name}" is encrypted, but no keys are available.`,
      );
    if (!envelope.integrity || !(await verifyHmacText(keys, payload, envelope.integrity))) {
      throw new CorruptEntryError('The integrity tag is wrong.');
    }
  }
  let value: unknown;
  try {
    if (flags.includes(PAYLOAD_FLAG.ENCRYPTED)) data = await decryptText(keys!, data);
    if (flags.includes('z')) {
      data = new TextDecoder().decode(
        await pipe(fromBase64Url(data), new DecompressionStream('gzip')),
      );
    }
    value = spec.deserialize ? spec.deserialize(data) : JSON.parse(data);
  } catch (cause) {
    throw new CorruptEntryError('The entry does not decode.', { cause });
  }

  let migrated = false;
  for (let version = envelope.schema_version + 1; version <= spec.version; version++) {
    const step = spec.migrations?.[version];
    if (step) value = step(value);
    migrated = true;
  }
  return { value, migrated };
}
