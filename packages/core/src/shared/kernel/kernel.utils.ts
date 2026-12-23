import type { IAuthStateSource } from '../../state/state.types';
import type { TSignOutReason } from '../../unit/unit.types';

import type { IControlInterface, ISubsystemDefinition, IUnitContext } from './kernel.types';

/**
 * @summary Calls a listener when the user signs out, or when another user signs in.
 * @description
 * It watches the unit `auth` (or another target) and its state view. A
 * refresh of the same user, a session restored at start, and Auth stopping
 * are not sign-outs. The listener must wipe the user data of the unit: its
 * state, its persisted state, its Storage collections, its memory and its
 * processors (docs/ARCHITECTURE.md §5.1).
 * @example
 * Example 1: In a subsystem
 * ```ts
 * requires: [{ target: 'auth', kind: 'optional' }],
 * init(ctx) {
 *   return watchSignOut(ctx, async () => {
 *     ctx.state.update((s) => void (s.items = []));
 *     await collection.clear();
 *   });
 * }
 * ```
 * @example
 * Example 2: Telling the reasons apart
 * ```ts
 * watchSignOut(ctx, (reason) => console.info(reason)); // 'sign-out' or 'user-changed'
 * ```
 * @param {IUnitContext<unknown>} ctx The context of the unit. It must declare the target as a dependency.
 * @param {Function} listener Wipes the data. A rejected promise is reported.
 * @param {string} [target='auth'] The id of the Auth subsystem. The default is `auth`.
 * @returns {() => void} Stops watching.
 * @throws {UnitContextError} When the unit does not declare the target in `requires`.
 * @public
 */
export function watchSignOut(
  ctx: IUnitContext<unknown>,
  listener: (reason: TSignOutReason) => void | Promise<void>,
  target: string = 'auth',
): () => void {
  let stopView: (() => void) | undefined;
  // The id of the user whose data the unit may keep; null when nobody is signed in.
  let owner: string | null = null;
  const fire = (reason: TSignOutReason) => {
    try {
      void Promise.resolve(listener(reason)).catch((error: unknown) => ctx.report(error));
    } catch (error) {
      ctx.report(error);
    }
  };
  const stopWatch = ctx.watch<IAuthStateSource>(target, (auth) => {
    stopView?.();
    stopView = undefined;
    // Auth stopped (that is not a sign-out), or the unit has no state view of Auth.
    if (typeof auth?.views?.state?.subscribe !== 'function') return;
    const read = () => {
      const { status, user } = auth.views.state.getSnapshot();
      const id = user?.id ?? null;
      if (status === 'UNAUTHENTICATED') {
        if (owner !== null) fire('sign-out');
        owner = null;
      } else if (id !== null) {
        if (owner !== null && id !== owner) fire('user-changed');
        owner = id;
      }
    };
    stopView = auth.views.state.subscribe(read);
    read();
  });
  return () => {
    stopWatch();
    stopView?.();
  };
}

/**
 * @summary Declares a subsystem with full type inference.
 *
 * @description
 * Returns `definition` unchanged, inferring `S` and `C` like
 * {@linkcode defineUnit}. Use `ReturnType<typeof subsystem.control>` to type
 * `kernel.unit(id).control` elsewhere.
 *
 * @example
 * Example 1: Declaring and typing a subsystem's control interface
 * ```ts
 * export const counter = defineSubsystem({
 *   id: 'counter',
 *   scope: 'tab',
 *   kind: 'featurized',
 *   state: { initial: { count: 0 }, policy: { count: { readable: true } } },
 *   control: (ctx) => ({
 *     commands: { increment: () => ctx.state.update((s) => void s.count++) },
 *     views: { state: ctx.state.readable },
 *   }),
 * });
 * export type CounterControl = ReturnType<typeof counter.control>;
 * ```
 *
 * @example
 * Example 2: Using the typed control interface
 * ```ts
 * kernel.unit<CounterControl>('counter').control?.commands.increment();
 * ```
 *
 * @template S The state shape, inferred from `state.initial`.
 * @template C The control interface, inferred from `control`.
 * @param {ISubsystemDefinition<S, C>} definition The definition.
 * @returns {ISubsystemDefinition<S, C>} The same definition.
 *
 * @public
 */
export function defineSubsystem<S extends object, C extends IControlInterface>(
  definition: ISubsystemDefinition<S, C>,
): ISubsystemDefinition<S, C> {
  return definition;
}
