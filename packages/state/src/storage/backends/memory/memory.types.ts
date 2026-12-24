/**
 * @fileoverview
 * @summary The types of `@webkrnl/backends` (memory).
 * @author MathAid
 */

import type {
  TBackendKind,
  TTransactionStrength,
  TCanonicalKey,
  IStorageEnvelope,
  ITransactionOp,
} from '../../storage.types';

import type { MemoryTransaction } from './transaction/transaction';

/**
 * @summary The state of the memory backend: one plain object for the module.
 * @description
 * It holds the envelopes, the open transactions and the read counts. Every
 * {@linkcode MemoryBackend} uses the same store, so two instances see the same data.
 *
 * @example
 * Example 1: Reading the store in a test
 * ```ts
 * useMemoryStore()._store.size; // the number of entries
 * ```
 *
 * @example
 * Example 2: Two backends, one store
 * ```ts
 * await new MemoryBackend().write(key, envelope);
 * await new MemoryBackend().read(key); // envelope
 * ```
 *
 * @public
 */
export interface IMemoryStore {
  /**
   * @summary The kind of the backend: `memory`.
   */
  kind: TBackendKind;
  /**
   * @summary The strongest transaction of the backend: `best-effort`.
   */
  transactionStrength: TTransactionStrength;
  /**
   * @summary The place of the backend in the old priority order.
   */
  priority: number;
  /**
   * @summary The envelopes, by key.
   */
  _store: Map<TCanonicalKey, IStorageEnvelope<unknown>>;
  /**
   * @summary Tells if `initialize` ran.
   */
  _initialized: boolean;
  /**
   * @summary The open transactions, by id.
   */
  _transactions: Map<string, MemoryTransaction<unknown>>;
  /**
   * @summary The number of reads of each key, for the `lfu` eviction policy.
   * @description A write resets the count of its key. The counts are lost
   * when the page reloads, so `lfu` works within one session.
   */
  _readCount: Map<TCanonicalKey, number>;
}

/**
 * @summary A buffered operation of a {@linkcode MemoryTransaction}.
 * @example
 * Example 1: A buffered write
 * ```ts
 * // { kind: 'write', key: 'shop:browser:1:cart:items', envelope: { payload: [], ... } }
 * ```
 * @example
 * Example 2: A buffered delete
 * ```ts
 * // { kind: 'delete', key: 'shop:browser:1:cart:items' }
 * ```
 * @template TRaw The type of the payload.
 * @public
 */
export interface IBufferedOp<TRaw> extends ITransactionOp {
  /**
   * @summary The envelope of a write.
   */
  envelope?: IStorageEnvelope<TRaw>;
}
