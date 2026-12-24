/**
 * @fileoverview
 * @summary The constructors of `@webkrnl/transport`.
 * @author MathAid
 */

import { assertDeadLetter } from './queue.schema';
import type { IDeadLetter } from './queue.types';

/**
 * @summary Creates an {@linkcode IDeadLetter} and checks it.
 * @description The Queue keeps each dead letter in Storage, so the app can show and retry it after a reload. The keys that are not given get their defaults (`attempts` 0). The result is a new object.
 * @example
 * Example 1: A value with its defaults
 * ```ts
 * createDeadLetter({ envelope: createEnvelope({ eventId: 'cart:checkout', payload: {} }, { source: 'cart', scope: 'tab', ids: () => 'id-1', now: () => 1 }), reason: 'undeliverable', failedAt: 2 });
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * createDeadLetter({ envelope: {}, reason: 'undeliverable', attempts: 0, failedAt: 2 } as never); // throws ValidationError
 * ```
 * @param {Omit<IDeadLetter, 'attempts'> & Partial<Pick<IDeadLetter, 'attempts'>>} fields The keys of the value.
 * @returns {IDeadLetter} The new value.
 * @throws {ValidationError} When a key has a wrong type or value.
 * @public
 */
export function createDeadLetter(
  fields: Omit<IDeadLetter, 'attempts'> & Partial<Pick<IDeadLetter, 'attempts'>>,
): IDeadLetter {
  const value = { attempts: 0, ...fields };
  assertDeadLetter(value);
  return value as IDeadLetter;
}
