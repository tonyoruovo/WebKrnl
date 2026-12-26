/**
 * @summary Thrown when a unit's state would stop being structured-cloneable.
 *
 * @description
 * Wraps the `DataCloneError` from `structuredClone` as its `cause`. Thrown by
 * {@linkcode createStateCell} for a bad initial value and by
 * {@linkcode IStateCell.update} for a bad update, which is then not applied.
 *
 * @example
 * Example 1: Storing a function is rejected
 * ```ts
 * cell.update((s) => { s.callback = () => {}; }); // throws StateSerializationError
 * ```
 *
 * @example
 * Example 2: Reading the original cause
 * ```ts
 * try { cell.update(recipe); } catch (error) { console.error((error as Error).cause); }
 * ```
 *
 * @public
 */
export class StateSerializationError extends Error {
  /**
   * @summary The name of the error class: `'StateSerializationError'`.
   */
  override readonly name = 'StateSerializationError';

  /**
   * @summary Creates the error for one refused state.
   * @param {string} unitId The unit whose state was rejected.
   * @param {unknown} cause The error from `structuredClone`.
   */
  constructor(unitId: string, cause: unknown) {
    super(`[${unitId}] State must be structured-cloneable.`, { cause });
  }
}
