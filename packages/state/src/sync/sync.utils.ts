/**
 * @fileoverview
 * @summary The constructors of `@webkrnl/state`.
 * @author MathAid
 */

import { assertChange, assertRemoteChange } from './sync.schema';
import type { IChange, IRemoteChange } from './sync.types';

/**
 * @summary Creates an {@linkcode IChange} and checks it.
 * @description Sync keeps each change in its outbox in Storage until the server accepts it. The keys that are not given get their defaults (`attempts` 0, `state` 'waiting', `force` false, `error` null). The result is a new object.
 * @example
 * Example 1: A value with its defaults
 * ```ts
 * createChange({ id: 'c1', entity: 'notes', entityId: 'n1', op: 'update', data: { text: 'hi' }, createdAt: 1, seq: 1 });
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * createChange({ id: 'c1', entity: 'notes', entityId: 'n1', op: 'patch', data: null, createdAt: 1, seq: 1, attempts: 0, state: 'waiting', force: false, error: null } as never); // throws ValidationError
 * ```
 * @template T The type of the data.
 * @param {Omit<IChange<T>, 'attempts' | 'state' | 'force' | 'error'> & Partial<Pick<IChange<T>, 'attempts' | 'state' | 'force' | 'error'>>} fields The keys of the value.
 * @returns {IChange<T>} The new value.
 * @throws {ValidationError} When a key has a wrong type or value.
 * @public
 */
export function createChange<T = unknown>(
  fields: Omit<IChange<T>, 'attempts' | 'state' | 'force' | 'error'> &
    Partial<Pick<IChange<T>, 'attempts' | 'state' | 'force' | 'error'>>,
): IChange<T> {
  const value = { attempts: 0, state: 'waiting', force: false, error: null, ...fields };
  assertChange(value);
  return value as IChange<T>;
}

/**
 * @summary Creates an {@linkcode IRemoteChange} and checks it.
 * @description The server sends the remote changes to Sync when it pulls. The keys that are not given get their defaults (none). The result is a new object.
 * @example
 * Example 1: A value with its defaults
 * ```ts
 * createRemoteChange({ entityId: 'n1', op: 'upsert', data: { text: 'hi' } });
 * ```
 * @example
 * Example 2: A wrong value
 * ```ts
 * createRemoteChange({ entityId: 'n1', op: 'create' } as never); // throws ValidationError
 * ```
 * @template T The type of the data.
 * @param {IRemoteChange<T>} fields The keys of the value.
 * @returns {IRemoteChange<T>} The new value.
 * @throws {ValidationError} When a key has a wrong type or value.
 * @public
 */
export function createRemoteChange<T = unknown>(fields: IRemoteChange<T>): IRemoteChange<T> {
  const value = { ...fields };
  assertRemoteChange(value);
  return value as IRemoteChange<T>;
}
