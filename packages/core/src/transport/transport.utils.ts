import type { IDeduplicator, ISerializedError } from './transport.types';

/**
 * @summary Converts any thrown value to a cloneable {@linkcode ISerializedError}.
 *
 * @example
 * Example 1: An Error
 * ```ts
 * serializeError(new TypeError('bad')); // { name: 'TypeError', message: 'bad', stack: '...' }
 * ```
 *
 * @example
 * Example 2: Anything else
 * ```ts
 * serializeError(42); // { name: 'Error', message: '42' }
 * ```
 *
 * @param {unknown} error The thrown value.
 * @returns {ISerializedError} Its name, message and stack.
 *
 * @public
 */
export function serializeError(error: unknown): ISerializedError {
  if (error instanceof Error) {
    return { name: error.name, message: error.message, stack: error.stack };
  }
  return { name: 'Error', message: String(error) };
}

/**
 * @summary Creates a {@linkcode IDeduplicator} that remembers the last `capacity` ids.
 *
 * @example
 * Example 1: In a receiver
 * ```ts
 * const dedupe = createDeduplicator(1000);
 * transport.onEnvelope((e) => { if (!dedupe.seen(e.metadata.messageId)) ingest(e); });
 * ```
 *
 * @example
 * Example 2: Sized for a burst
 * ```ts
 * createDeduplicator(10_000);
 * ```
 *
 * @param {number} capacity The most ids remembered; at least 1.
 * @returns {IDeduplicator} The deduplicator.
 * @throws {RangeError} When `capacity` is below 1.
 *
 * @public
 */
export function createDeduplicator(capacity: number): IDeduplicator {
  if (capacity < 1) throw new RangeError('IDeduplicator capacity must be at least 1.');
  const ids = new Set<string>();
  return {
    capacity,
    seen(id) {
      if (ids.has(id)) return true;
      ids.add(id);
      if (ids.size > capacity) ids.delete(ids.values().next().value!);
      return false;
    },
  };
}
