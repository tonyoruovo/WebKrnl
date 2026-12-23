/**
 * @fileoverview
 * @summary The validators of the State module: the persisted state of a unit.
 * @author MathAid
 */

import { ValidationError } from '../shared/shared.error';
import { isPOJO } from '../shared/shared.schema';

import type { IPersistedState } from './state.types';

/**
 * @summary Tells whether a value is an {@linkcode IPersistedState}.
 * @description A persistence adapter reads the state from storage, where a
 * user or an old version can change it. The kernel checks it before it
 * restores the keys. `version` is a whole number that is not negative, and
 * `data` is a plain object.
 * @example
 * Example 1: A saved state
 * ```ts
 * isPersistedState({ version: 2, data: { theme: 'dark' } }); // true
 * ```
 * @example
 * Example 2: A damaged entry
 * ```ts
 * isPersistedState({ version: '2', data: null }); // false
 * ```
 * @param {unknown} value The value to test.
 * @returns {boolean} `true` when `value` is a valid {@linkcode IPersistedState}.
 * @public
 */
export function isPersistedState(value: unknown): value is IPersistedState<object> {
  return (
    isPOJO(value) &&
    typeof value.version === 'number' &&
    Number.isInteger(value.version) &&
    value.version >= 0 &&
    isPOJO(value.data)
  );
}

/**
 * @summary Throws when a value is not an {@linkcode IPersistedState}.
 * @example
 * Example 1: In a persistence adapter
 * ```ts
 * const state = JSON.parse(localStorage.getItem(id) ?? 'null');
 * if (state !== null) assertPersistedState(state);
 * ```
 * @example
 * Example 2: A damaged entry
 * ```ts
 * assertPersistedState({ data: {} }); // throws ValidationError
 * ```
 * @param {unknown} value The value to check.
 * @returns {void} Nothing. After the call, TypeScript treats `value` as an {@linkcode IPersistedState}.
 * @throws {ValidationError} When `value` is not a valid {@linkcode IPersistedState}.
 * @public
 */
export function assertPersistedState(value: unknown): asserts value is IPersistedState<object> {
  if (!isPersistedState(value)) {
    throw new ValidationError(
      'IPersistedState',
      'It needs a whole `version` and a plain `data` object.',
    );
  }
}
