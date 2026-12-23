import { microtask, rethrowLater } from '../shared/shared.io';
import { deepFreeze } from '../shared/shared.utils';

import { StateSerializationError } from './state.error';
import { assertPersistedState } from './state.schema';
import type {
  IPersistedState,
  IExposure,
  IRingBuffer,
  IStateCell,
  IStore,
  IView,
  TPolicyShape,
  TReadableKeys,
  TSchedule,
} from './state.types';

/**
 * @summary Lists the keys of `S` whose exposure has `flag` set.
 * @template S The state shape.
 * @param {TPolicyShape<S>} policy The policy.
 * @param {keyof IExposure} flag `readable` or `persisted`.
 * @returns {(keyof S)[]} The matching keys.
 * @internal
 */
function keysWith<S>(policy: TPolicyShape<S>, flag: keyof IExposure): (keyof S)[] {
  return (Object.keys(policy) as (keyof S)[]).filter((key) => policy[key]?.[flag] === true);
}

/**
 * @summary Shallow equality over the listed keys, so the readable view keeps its identity.
 * @template S The state shape.
 * @param {Partial<S>} a One object.
 * @param {Partial<S>} b The other.
 * @param {readonly (keyof S)[]} keys The keys to compare.
 * @returns {boolean} `true` when every listed key is `Object.is`-equal.
 * @internal
 */
function sameKeys<S>(a: Partial<S>, b: Partial<S>, keys: readonly (keyof S)[]): boolean {
  return keys.every((key) => Object.is(a[key], b[key]));
}

/**
 * @summary Copies the listed keys that exist in `source`.
 * @template S The state shape.
 * @param {Readonly<S>} source The object to copy from.
 * @param {readonly (keyof S)[]} keys The keys to copy.
 * @returns {Partial<S>} A new object with those keys.
 * @internal
 */
function pick<S>(source: Readonly<S>, keys: readonly (keyof S)[]): Partial<S> {
  const out: Partial<S> = {};
  for (const key of keys) if (key in (source as object)) out[key] = source[key];
  return out;
}

/**
 * @summary Creates a {@linkcode IStateCell} from a {@linkcode IStateDefinition}.
 *
 * @description
 * Clones `definition.initial` (rejecting values that cannot be cloned),
 * builds the store and the readable view, and returns the cell. The kernel
 * calls it for every unit; call it directly to test state logic in isolation.
 *
 * @example
 * Example 1: A private token and a readable user
 * ```ts
 * const cell = createStateCell('auth', {
 *   initial: { user: null as string | null, token: '' },
 *   policy: { user: { readable: true, persisted: true } }, // token stays private
 * });
 * cell.update((s) => { s.user = 'ada'; });
 * cell.readable.getSnapshot(); // { user: 'ada' }
 * ```
 *
 * @example
 * Example 2: Synchronous notifications in a test
 * ```ts
 * const cell = createStateCell('unit', { initial: { n: 0 } }, (flush) => flush());
 * ```
 *
 * @template S The state shape. Must be an object.
 * @template TPolicy The type of the policy. It is inferred: the readable keys of the cell come from it.
 * @param {string} unitId The owning unit, for error messages.
 * @param {IStateDefinition<S>} definition The state definition.
 * @param {TSchedule} [schedule] Notification scheduling. Defaults to `queueMicrotask`.
 * @returns {IStateCell<S, TReadableKeys<TPolicy> & keyof S>} The cell. Its readable view has the readable keys of the policy.
 * @throws {StateSerializationError} When `definition.initial` is not structured-cloneable.
 *
 * @public
 */
export function createStateCell<
  S extends object,
  const TPolicy extends TPolicyShape<S> = Record<never, never>,
>(
  unitId: string,
  definition: {
    readonly initial: S;
    readonly policy?: TPolicy;
    readonly version?: number;
  },
  schedule?: TSchedule,
): IStateCell<S, TReadableKeys<TPolicy> & keyof S> {
  type TReadable = TReadableKeys<TPolicy> & keyof S;
  const policy = definition.policy ?? {};
  const version = definition.version ?? 1;
  const readableKeys = keysWith(policy, 'readable');
  const persistedKeys = keysWith(policy, 'persisted');

  /**
   * @throws {StateSerializationError} When a unit's state would stop being structured-cloneable.
   */
  const clone = (value: S): S => {
    try {
      return structuredClone(value);
    } catch (cause) {
      throw new StateSerializationError(unitId, cause);
    }
  };

  const store = createStore<S>(clone(definition.initial), schedule);

  return {
    get: () => store.view.getSnapshot(),
    update(recipe) {
      const draft = clone(store.view.getSnapshot() as S);
      recipe(draft);
      store.set(clone(draft));
    },
    view: store.view,
    readable: deriveView(
      store.view,
      (state) => pick(state, readableKeys) as Pick<S, TReadable>,
      (a, b) => sameKeys(a as Partial<S>, b as Partial<S>, readableKeys),
    ),
    readableKeys: Object.freeze(readableKeys.map(String)),
    persist: () => ({ version, data: clone(pick(store.view.getSnapshot(), persistedKeys) as S) }),
    restore(persisted) {
      if (persisted.version !== version) return false;
      const restored = pick(persisted.data as S, persistedKeys);
      store.set(clone({ ...(store.view.getSnapshot() as S), ...restored }));
      return true;
    },
    reset: () => store.set(clone(definition.initial)),
  };
}

/**
 * @summary Creates a {@linkcode IRingBuffer}.
 *
 * @example
 * Example 1: The last 1000 log entries
 * ```ts
 * const entries = createRingBuffer<LogEntry>(1000);
 * ```
 *
 * @example
 * Example 2: Synchronous notification in a test
 * ```ts
 * const ring = createRingBuffer<number>(10, (flush) => flush());
 * ```
 *
 * @template T The item type.
 * @param {number} capacity The most items kept; at least 1.
 * @param {TSchedule} [schedule=queueMicrotask] When listeners run after a change.
 * @returns {IRingBuffer<T>} The buffer.
 * @throws {RangeError} When `capacity` is below 1.
 *
 * @public
 */
export function createRingBuffer<T>(
  capacity: number,
  schedule: TSchedule = microtask,
): IRingBuffer<T> {
  if (!(capacity >= 1)) throw new RangeError('IRingBuffer capacity must be at least 1.');
  let items: T[] = [];
  let dropped = 0;
  let snapshot: readonly T[] = Object.freeze([]);
  let dirty = false;
  let scheduled = false;
  const listeners = new Set<() => void>();

  const flush = () => {
    scheduled = false;
    for (const listener of [...listeners]) {
      try {
        listener();
      } catch (error) {
        rethrowLater(error);
      }
    }
  };
  const changed = () => {
    dirty = true;
    if (scheduled || listeners.size === 0) return;
    scheduled = true;
    schedule(flush);
  };

  const view: IView<readonly T[]> = {
    getSnapshot() {
      if (dirty) {
        snapshot = Object.freeze([...items]);
        dirty = false;
      }
      return snapshot;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };

  return {
    capacity,
    get size() {
      return items.length;
    },
    get dropped() {
      return dropped;
    },
    view,
    push(item) {
      items.push(deepFreeze(item) as T);
      changed();
      if (items.length <= capacity) return undefined;
      dropped += 1;
      return items.shift();
    },
    clear() {
      if (items.length === 0) return;
      items = [];
      changed();
    },
    toArray: () => [...items],
  };
}

/**
 * @summary Creates a {@linkcode IStore} and its view.
 *
 * @description
 * Returns a store whose snapshot starts as `initial` (deep-frozen). Listeners
 * run once per flush, however many `set` calls happened before it. A listener
 * that throws does not stop the others; its error is rethrown asynchronously,
 * so it still reaches the console and error trackers.
 *
 * Use it whenever a unit or an adapter needs to publish a changing value.
 *
 * @example
 * Example 1: Batched renders
 * ```ts
 * const counter = createStore({ count: 0 });
 * counter.view.subscribe(() => render(counter.view.getSnapshot()));
 * counter.set({ count: 1 });
 * counter.set({ count: 2 }); // one render, with { count: 2 }
 * ```
 *
 * @example
 * Example 2: Synchronous notifications for tests
 * ```ts
 * const store = createStore(0, (flush) => flush());
 * ```
 *
 * @template T The value's type.
 * @param {T} initial The initial snapshot.
 * @param {TSchedule} [schedule=queueMicrotask] How a notification flush is scheduled.
 * @returns {IStore<T>} The store.
 *
 * @public
 */
export function createStore<T>(initial: T, schedule: TSchedule = microtask): IStore<T> {
  let snapshot = deepFreeze(initial);
  let scheduled = false;
  const listeners = new Set<() => void>();

  const flush = () => {
    scheduled = false;
    for (const listener of [...listeners]) {
      try {
        listener();
      } catch (error) {
        rethrowLater(error);
      }
    }
  };

  return {
    view: {
      getSnapshot: () => snapshot,
      subscribe(listener) {
        listeners.add(listener);
        return () => {
          listeners.delete(listener);
        };
      },
    },
    set(next) {
      if (Object.is(next, snapshot)) return;
      snapshot = deepFreeze(next);
      if (!scheduled && listeners.size > 0) {
        scheduled = true;
        schedule(flush);
      }
    },
  };
}

/**
 * @summary Derives a view from another view.
 *
 * @description
 * Returns a {@linkcode IView} whose snapshot is `select(source snapshot)`. It is
 * recomputed lazily when the source changes, and keeps its previous identity
 * when `equals` reports the new value as equal, so consumers of the derived
 * view are not notified for changes they do not see.
 *
 * State cells use it to expose only their readable keys.
 *
 * @example
 * Example 1: A view of one field
 * ```ts
 * const user = deriveView(auth.view, (s) => s.user);
 * ```
 *
 * @example
 * Example 2: Keeping identity for structurally equal values
 * ```ts
 * const flags = deriveView(
 *   settings.view,
 *   (s) => ({ dark: s.dark, compact: s.compact }),
 *   (a, b) => a.dark === b.dark && a.compact === b.compact,
 * );
 * ```
 *
 * @template S The source value's type.
 * @template T The derived value's type.
 * @param {IView<S>} source The view to derive from.
 * @param {(snapshot: Readonly<S>) => T} select Computes the derived value.
 * @param {(a: T, b: T) => boolean} [equals=Object.is] Decides whether a new value equals the old one.
 * @returns {IView<T>} The derived view.
 *
 * @public
 */
export function deriveView<S, T>(
  source: IView<S>,
  select: (snapshot: Readonly<S>) => T,
  equals: (a: T, b: T) => boolean = Object.is,
): IView<T> {
  let lastSource = source.getSnapshot();
  let derived = deepFreeze(select(lastSource));

  const current = (): Readonly<T> => {
    const snapshot = source.getSnapshot();
    if (snapshot !== lastSource) {
      lastSource = snapshot;
      const next = select(snapshot);
      if (!equals(next, derived as T)) derived = deepFreeze(next);
    }
    return derived;
  };

  return {
    getSnapshot: current,
    subscribe(listener) {
      let seen = current();
      return source.subscribe(() => {
        const next = current();
        if (next !== seen) {
          seen = next;
          listener();
        }
      });
    },
  };
}

/**
 * @summary Creates the persisted state of a unit: the values of its persisted keys and the version of its state definition.
 * @description A persistence adapter or a test uses it to build a state that the kernel restores.
 * @example
 * Example 1: A saved theme
 * ```ts
 * createPersistedState({ theme: 'dark' }, 2); // { version: 2, data: { theme: 'dark' } }
 * ```
 * @example
 * Example 2: Seeding the memory persistence of a test
 * ```ts
 * createMemoryPersistence({ prefs: createPersistedState({ theme: 'dark' }) });
 * ```
 * @template S The state shape.
 * @param {Partial<S>} data The values of the persisted keys.
 * @param {number} [version=1] The version of the state definition.
 * @returns {IPersistedState<S>} A new persisted state.
 * @throws {ValidationError} When `version` is not a whole number that is not negative, or `data` is not a plain object.
 * @public
 */
export function createPersistedState<S>(data: Partial<S>, version = 1): IPersistedState<S> {
  const state = { version, data: { ...data } };
  assertPersistedState(state);
  return state as IPersistedState<S>;
}
