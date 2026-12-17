/**
 * @fileoverview
 * @summary The undefined of `@webkrnl/backends` (memory).
 * @author MathAid
 */

import type { IMemoryStore } from './memory.types';

const store: IMemoryStore = {
  kind: 'memory',
  transactionStrength: 'best-effort',
  priority: 3,
  _store: new Map(),
  _initialized: false,
  _transactions: new Map(),
  _readCount: new Map(),
};

/**
 * @summary Returns the store of the memory backend.
 * @example
 * Getting the store
 * ```ts
 * const store = useMemoryStore();
 * ```
 * @returns {IMemoryStore} The one store of the module.
 * @public
 */
export function useMemoryStore(): IMemoryStore {
  return store;
}
