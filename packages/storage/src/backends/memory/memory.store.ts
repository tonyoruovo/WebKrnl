/**
 * @fileoverview
 * @summary The undefined of `@webkrnl/backends` (memory).
 * @author MathAid
 */

import type { IMemoryStore } from './memory.types';

/** @summary The one store of the module, created on first use (C-06). */
let store: IMemoryStore | undefined;

/**
 * @summary Returns the store of the memory backend.
 * @example
 * Getting the store
 * ```ts
 * const store = useMemoryStore();
 * ```
 * @description The store is created on the first call, then the same store is returned.
 * @returns {IMemoryStore} The one store of the module.
 * @public
 */
export function useMemoryStore(): IMemoryStore {
  return (store ??= {
    kind: 'memory',
    transactionStrength: 'best-effort',
    priority: 3,
    _store: new Map(),
    _initialized: false,
    _transactions: new Map(),
    _readCount: new Map(),
  });
}
