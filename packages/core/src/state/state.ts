/**
 * @fileoverview
 * @summary Owned, serializable unit state with an exposure policy.
 * @description
 * Implements docs/ARCHITECTURE.md §5:
 *
 * - **Owned:** only the owning unit holds the {@linkcode StateCell} with
 *   `update`. Everyone else sees the `readable` view.
 * - **Serializable:** every update is checked with `structuredClone`, so
 *   functions, symbols and DOM nodes are rejected.
 * - **Exposure policy:** each key is private, readable, persisted, or both.
 * - **Restoration:** only persisted keys, and only from the same schema version.
 *
 * ```text
 *   state { user, token, visits }      policy
 *   +-- user    readable + persisted   --> readable view, persist()
 *   +-- token   (private)              --> owner only
 *   +-- visits  persisted              --> persist() only
 *   ```
 *
 * @example
 * Declaring a unit's state
 * ```ts
 * defineSubsystem({
 *   id: 'auth',
 *   scope: 'window',
 *   kind: 'featurized',
 *   state: {
 *     initial: { user: null as string | null, token: '' },
 *     policy: { user: { readable: true, persisted: true } },
 *     version: 2,
 *   },
 *   control: (ctx) => ({ commands: {}, views: { state: ctx.state.readable } }),
 * });
 * ```
 *
 * @example
 * Using a state cell directly
 * ```ts
 * const cell = createStateCell('prefs', { initial: { theme: 'light' }, policy: { theme: { readable: true } } });
 * cell.update((s) => { s.theme = 'dark'; });
 * cell.readable.getSnapshot(); // { theme: 'dark' }
 * ```
 *
 * @throws {StateSerializationError} When an update or the initial value is not structured-cloneable.
 * @author MathAid
 */
