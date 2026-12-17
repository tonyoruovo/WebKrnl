import type { IAuthStateSource } from '../../state';
import type { TSignOutReason } from '../../unit';

import type { Kernel } from './kernel';
import type {
  IControlInterface,
  IPacketRouter,
  ISubsystemDefinition,
  IUnitContext,
} from './kernel.types';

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
 * @throws {Error} When the unit does not declare the target in `requires`.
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
 * @summary The default router: delivers in the same realm, straight to the kernel.
 *
 * @description
 * Requests go to {@linkcode Kernel.deliver}, broadcasts to
 * {@linkcode Kernel.broadcast}. No queueing, priorities or retries: the
 * Queue (M3) adds those.
 *
 * @example
 * Example 1: Wrapping it
 * ```ts
 * const kernel = new Kernel(subsystems, { router: (k) => withLogging(directRouter(k)) });
 * ```
 *
 * @example
 * Example 2: It is the default
 * ```ts
 * new Kernel(subsystems); // same as { router: directRouter }
 * ```
 *
 * @param {Kernel} kernel The kernel to deliver to.
 * @returns {IPacketRouter} The router.
 *
 * @public
 */
export function directRouter(kernel: Kernel): IPacketRouter {
  return {
    route: (envelope) =>
      envelope.metadata.target === null ? kernel.broadcast(envelope) : kernel.deliver(envelope),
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
