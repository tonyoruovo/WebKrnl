import type { IControlInterface } from '../shared/kernel/kernel.types';

/**
 * @summary Tells whether a type is `any`.
 * @internal
 */
type TIsAny<T> = 0 extends 1 & T ? true : false;

/**
 * @summary The {@linkcode IExposure} of every key of a state shape. Keys left out are private.
 *
 * @description
 * `TReadable` is the union of the readable keys (ARCHITECTURE §24.3). The
 * type checks that the policy agrees with it: each key in `TReadable` must
 * have `readable: true`. A readable key that `TReadable` leaves out is only
 * hidden from the type, so the type never shows a key that the view does not
 * have. The default is `never`.
 *
 * `defineUnit` and `defineSubsystem` infer `TReadable` from the policy, so an
 * author writes it only in a type written by hand.
 *
 * @example
 * Example 1: A policy for an auth state
 * ```ts
 * const policy: TExposurePolicy<{ user: string | null; token: string }, 'user'> = {
 *   user: { readable: true, persisted: true },
 * };
 * ```
 *
 * @example
 * Example 2: A policy that does not agree is a compile error
 * ```ts
 * // Error: `user` is in TReadable, so it needs `readable: true`.
 * const policy: TExposurePolicy<{ user: string | null }, 'user'> = { user: { persisted: true } };
 * ```
 *
 * @template S The state shape.
 * @template TReadable The readable keys. The name is a placeholder (CC-16).
 * @public
 */
export type TExposurePolicy<S, TReadable extends keyof S = never> =
  TIsAny<S> extends true
    ? object
    : {
        readonly [K in TReadable]-?: IExposure & { readonly readable: true };
      } & {
        readonly [K in keyof S]?: IExposure;
      };

/**
 * @summary The keys that a policy marks `readable: true`.
 *
 * @description
 * Use it to type a policy that is a separate constant. Give the constant
 * `as const`, so that `readable: true` keeps its literal type.
 *
 * @example
 * A policy in a constant
 * ```ts
 * const policy = { theme: { readable: true, persisted: true }, draft: { persisted: true } } as const;
 * type TPrefsReadable = TReadableKeys<typeof policy>; // 'theme'
 * ```
 *
 * @template TPolicy The type of the policy object.
 * @public
 */
export type TReadableKeys<TPolicy> = {
  [K in keyof TPolicy]-?: TPolicy[K] extends { readonly readable: true } ? K : never;
}[keyof TPolicy];

/**
 * @summary The shape of a policy before the readable keys are known: each key has an {@linkcode IExposure}.
 * @description `defineUnit` and `defineSubsystem` infer a policy of this shape,
 * then derive the readable keys with {@linkcode TReadableKeys}.
 * @example
 * A policy shape
 * ```ts
 * const shape: TPolicyShape<{ theme: string }> = { theme: { readable: true } };
 * ```
 * @template S The state shape.
 * @public
 */
export type TPolicyShape<S> = { readonly [K in keyof S]?: IExposure };

/**
 * @summary Schedules a notification flush.
 * @description
 * A function that receives the flush callback and runs it later. The default,
 * `queueMicrotask`, flushes once at the end of the current task. Tests can pass
 * `(flush) => flush()` to notify synchronously.
 *
 * @example
 * Synchronous notifications in a test
 * ```ts
 * const store = createStore(0, (flush) => flush());
 * ```
 *
 * @public
 */
export type TSchedule = (flush: () => void) => void;

/**
 * The part of Auth that the signal reads. The core does not import `@webkrnl/auth`.
 *
 * @internal
 * @private
 */
export interface IAuthStateSource extends IControlInterface {
  readonly views: {
    readonly state: IView<{
      readonly status?: string;
      readonly user?: { readonly id: string } | null;
    }>;
  };
}

/**
 * @summary How one state key may leave its unit.
 *
 * @description
 * Two optional flags. `readable` puts the key in the cell's `readable` view,
 * which a unit can hand out through its control interface. `persisted`
 * includes the key in `persist()` and lets `restore()` bring it back on the
 * next boot. A key with neither flag is private to the unit.
 *
 * @example
 * Example 1: Visible and remembered
 * ```ts
 * const theme: IExposure = { readable: true, persisted: true };
 * ```
 *
 * @example
 * Example 2: Remembered but not shown
 * ```ts
 * const lastSync: IExposure = { persisted: true };
 * ```
 *
 * @public
 */
export interface IExposure {
  /**
   * @summary Shows the key in `ctx.state.readable`, and so in the control interface.
   * @description The default is `false`: the key stays private to the unit.
   */
  readonly readable?: boolean;
  /**
   * @summary Saves the key through the kernel's persistence and restores it at the next boot.
   * @description The default is `false`.
   */
  readonly persisted?: boolean;
}

/**
 * @summary How a unit declares its state.
 *
 * @description
 * Holds the `initial` value (structured-cloneable), the optional per-key
 * `policy`, and the schema `version` of the persisted keys (default `1`).
 * `TReadable` is the union of the readable keys, and the policy must agree
 * with it (see {@linkcode TExposurePolicy}).
 *
 * Every unit definition has one. The kernel turns it into a
 * {@linkcode IStateCell} when the unit is registered. Bump `version` when the
 * persisted keys change shape: persisted state from another version is
 * ignored instead of being restored into the wrong shape.
 *
 * @example
 * Example 1: Private state only
 * ```ts
 * const definition: IStateDefinition<{ retries: number }> = { initial: { retries: 0 } };
 * ```
 *
 * @example
 * Example 2: A versioned, persisted preference
 * ```ts
 * const definition: IStateDefinition<{ theme: 'light' | 'dark' }, 'theme'> = {
 *   initial: { theme: 'light' },
 *   policy: { theme: { readable: true, persisted: true } },
 *   version: 3,
 * };
 * ```
 *
 * @template S The state shape.
 * @template TReadable The readable keys. The name is a placeholder (CC-16).
 * @public
 */
export interface IStateDefinition<S, TReadable extends keyof S = never> {
  /**
   * @summary The initial value of the state.
   * @description The value must be structured-cloneable.
   */
  readonly initial: S;
  /**
   * @summary The exposure of each key.
   * @description A key that is not in the policy is private and not persisted.
   * The policy must agree with `TReadable`.
   */
  readonly policy?: TExposurePolicy<S, TReadable>;
  /**
   * @summary The schema version of the persisted keys.
   * @description The kernel ignores persisted state from another version. The
   * default is `1`. Increase it when the shape of a persisted key changes.
   */
  readonly version?: number;
}

/**
 * @summary The persisted part of a unit's state, tagged with its schema version.
 *
 * @description
 * `data` holds only the keys marked `persisted`; `version` is the state
 * definition's version when it was written. It is what
 * {@linkcode IStateCell.persist} returns and what persistence adapters store.
 *
 * @example
 * Example 1: What a preference unit persists
 * ```ts
 * const saved: IPersistedState<{ theme: string }> = { version: 1, data: { theme: 'dark' } };
 * ```
 *
 * @example
 * Example 2: Storing it in a persistence adapter
 * ```ts
 * const persistence: StatePersistence = {
 *   load: (id) => JSON.parse(localStorage.getItem(id) ?? 'null') ?? undefined,
 *   save: (id, state) => localStorage.setItem(id, JSON.stringify(state)),
 * };
 * ```
 *
 * @template S The state shape.
 * @public
 */
export interface IPersistedState<S> {
  /**
   * @summary The version of the state definition when the state was saved.
   */
  readonly version: number;
  /**
   * @summary The values of the persisted keys.
   */
  readonly data: Partial<S>;
}

/**
 * @summary The owner's handle on a unit's state.
 *
 * @description
 * A state cell holds one unit's state. `get` reads it (frozen), `update`
 * changes it through a draft copy, `view` observes all of it, and `readable`
 * observes only the keys marked readable. `persist` and `restore` move the
 * persisted keys in and out, guarded by the schema version.
 *
 * The kernel creates one per unit and hands it to the unit as `ctx.state`.
 * Only the unit holds it; it shares `readable` (never the cell) through its
 * control interface.
 *
 * @example
 * Example 1: Updating through a draft
 * ```ts
 * ctx.state.update((s) => {
 *   s.items.push(item);
 *   s.count += 1;
 * });
 * ```
 *
 * @example
 * Example 2: Exposing the readable keys
 * ```ts
 * control: (ctx) => ({ commands: {}, views: { state: ctx.state.readable } }),
 * ```
 *
 * @example
 * Example 3: Round-tripping persisted keys
 * ```ts
 * const saved = cell.persist();
 * otherCell.restore(saved); // true when the versions match
 * ```
 *
 * @template S The state shape.
 * @template TReadable The readable keys. The name is a placeholder (CC-16).
 * @public
 * @see {@linkcode createStateCell}
 */
export interface IStateCell<S, TReadable extends keyof S = never> {
  /**
   * @summary Returns the current state.
   * @returns {Readonly<S>} The frozen state.
   */
  get(): Readonly<S>;
  /**
   * @summary Changes the state through a draft copy.
   * @description The recipe mutates a clone of the current state. The result
   * is checked, frozen and published; listeners are notified once per task.
   * @param {(draft: S) => void} recipe Mutates the draft.
   * @throws {StateSerializationError} When the result is not structured-cloneable. The state is unchanged.
   */
  update(recipe: (draft: S) => void): void;
  /** @summary The full state, observable. For the owner only. */
  readonly view: IView<S>;
  /**
   * @summary Only the readable keys, observable. Safe to hand out.
   * @description The snapshot has exactly the keys in `TReadable`, and none of
   * them is optional (ARCHITECTURE §24.3).
   */
  readonly readable: IView<Pick<S, TReadable>>;
  /**
   * @summary The readable keys at run time, in the order of the policy.
   * @description The array is frozen. `createControlInterface` adds the
   * `state` view only when it is not empty. The type is `string`, so that a
   * cell with readable keys can stand where a cell without them is expected.
   */
  readonly readableKeys: readonly string[];
  /**
   * @summary Returns the persisted keys, tagged with the schema version.
   * @returns {IPersistedState<S>} A copy of the persisted keys.
   */
  persist(): IPersistedState<S>;
  /**
   * @summary Restores persisted keys when the schema version matches.
   * @description Keys that are not marked persisted are ignored, even if present in `persisted.data`.
   * @param {IPersistedState<S>} persisted State from a previous `persist()`.
   * @returns {boolean} `true` when the state was restored; `false` on a version mismatch.
   */
  restore(persisted: IPersistedState<S>): boolean;
  /**
   * @summary Sets the state back to its initial value.
   * @description A Page-scope unit starts a new page with it (ARCHITECTURE §22.1).
   * @returns {void}
   */
  reset(): void;
}

/**
 * @summary A read-only value that can be observed.
 *
 * @description
 * A view has two members: {@linkcode IView.getSnapshot getSnapshot}, which
 * returns the current value as a frozen snapshot, and
 * {@linkcode IView.subscribe subscribe}, which registers a listener and returns
 * its unsubscribe function. The snapshot keeps the same identity until the
 * value changes, and listeners run once per task, however many changes
 * happened in it.
 *
 * Views are how every unit exposes its state to the outside (control
 * interfaces, lifecycles, processor status). Consumers never get a mutable
 * reference, so only the owning unit can change what they see.
 *
 * Listeners take no arguments: read the new value with `getSnapshot()`.
 *
 * @example
 * Example 1: Reading and observing a unit's lifecycle
 * ```ts
 * const lifecycle = kernel.unit('storage').lifecycle;
 * console.log(lifecycle.getSnapshot().status);
 * const stop = lifecycle.subscribe(() => console.log(lifecycle.getSnapshot().status));
 * stop();
 * ```
 *
 * @example
 * Example 2: Binding to React
 * ```tsx
 * const state = useSyncExternalStore(view.subscribe, view.getSnapshot);
 * ```
 *
 * @example
 * Example 3: Binding to Vue
 * ```ts
 * const state = shallowRef(view.getSnapshot());
 * onScopeDispose(view.subscribe(() => (state.value = view.getSnapshot())));
 * ```
 *
 * @template T The value's type. Snapshots are `Readonly<T>`.
 *
 * @public
 * @see {@linkcode createStore}
 * @see {@linkcode deriveView}
 */
export interface IView<T> {
  /**
   * @summary Returns the current snapshot.
   * @description The same reference is returned until the value changes, so
   * comparing snapshots with `===` detects changes.
   * @returns {Readonly<T>} The frozen current value.
   */
  getSnapshot(): Readonly<T>;
  /**
   * @summary Registers a listener that runs after changes.
   * @description The listener runs at most once per task, after the changes
   * made in that task. It receives no arguments.
   * @param {() => void} listener Called after a change.
   * @returns {() => void} Removes the listener.
   */
  subscribe(listener: () => void): () => void;
}

/**
 * @summary The owner's side of a view: the view plus the right to change it.
 *
 * @description
 * A store pairs a {@linkcode IView} (`view`) with `set`, which replaces the
 * snapshot. The owner keeps the store and hands out only `store.view`.
 *
 * Stores back every observable value in the kernel: lifecycles, state cells,
 * the kernel's status map, and processor status.
 *
 * @example
 * Example 1: A connectivity store
 * ```ts
 * const connectivity = createStore({ online: true });
 * connectivity.set({ online: false });
 * ```
 *
 * @example
 * Example 2: Setting an equal value is ignored
 * ```ts
 * const store = createStore('a');
 * store.set('a'); // no notification: Object.is('a', 'a')
 * ```
 *
 * @template T The value's type.
 *
 * @public
 * @see {@linkcode createStore}
 */
export interface IStore<T> {
  /** @summary The read-only view to hand to consumers. */
  readonly view: IView<T>;
  /**
   * @summary Replaces the snapshot and schedules a notification.
   * @description A value `Object.is`-equal to the current snapshot is ignored.
   * The new value is deep-frozen before it is published.
   * @param {T} next The new snapshot.
   */
  set(next: T): void;
}

/**
 * @summary A bounded, append-only list with an observable view.
 *
 * @description
 * `push` appends (evicting the oldest item at capacity and returning it),
 * `clear` empties it, `size` and `dropped` count what is kept and what was
 * evicted, `toArray` copies it, and `view` observes it (oldest first).
 *
 * @example
 * Example 1: Eviction
 * ```ts
 * const ring = createRingBuffer<number>(2);
 * ring.push(1); ring.push(2);
 * ring.push(3); // returns 1
 * ring.dropped; // 1
 * ```
 *
 * @example
 * Example 2: Searching it
 * ```ts
 * ring.toArray().filter((entry) => entry.level === 'ERROR');
 * ```
 *
 * @template T The item type.
 * @public
 */
export interface IRingBuffer<T> {
  /**
   * @summary The largest number of items that the buffer keeps.
   */
  readonly capacity: number;
  /**
   * @summary The number of items in the buffer now.
   */
  readonly size: number;
  /**
   * @summary The number of items that the buffer removed because it was full.
   * @description `clear` does not change this number.
   */
  readonly dropped: number;
  /**
   * @summary The items as a view, oldest first.
   * @description The snapshot is frozen. The buffer makes a new snapshot only
   * when it is read after a change.
   */
  readonly view: IView<readonly T[]>;
  /**
   * @summary Adds an item at the end and freezes it.
   * @description When the buffer is full, it removes the oldest item and returns it.
   * @example
   * Keeping the last 100 events
   * ```ts
   * const evicted = ring.push(event);
   * ```
   * @param {T} item The item.
   * @returns {T | undefined} The removed item, when the buffer was full.
   */
  push(item: T): T | undefined;
  /**
   * @summary Removes all items.
   * @example
   * Clearing a log
   * ```ts
   * ring.clear();
   * ```
   */
  clear(): void;
  /**
   * @summary Copies the items, oldest first.
   * @example
   * Searching the items
   * ```ts
   * ring.toArray().filter((entry) => entry.level === 'ERROR');
   * ```
   * @returns {T[]} A new array.
   */
  toArray(): T[];
}
