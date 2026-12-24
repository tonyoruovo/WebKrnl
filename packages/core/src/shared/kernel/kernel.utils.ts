import { SCOPE } from '../../scope/scope.const';
import type { IAuthStateSource, TPolicyShape } from '../../state/state.types';
import type { IUnitDefinition, TSignOutReason } from '../../unit/unit.types';

import { AUTH_TARGET, NO_CONTROL, SUBSYSTEM_KIND } from './kernel.const';
import { FeatureConflictError } from './kernel.error';
import { assertControlInterface } from './kernel.schema';
import type {
  IControlInterface,
  IControlParts,
  IGroupDraft,
  ISubsystemDefinition,
  IUnitContext,
  TControlCommands,
  TControlInterfaceOf,
  TControlViews,
  TDefinedGroup,
  TDefinedSubsystem,
  TSubsystemDraft,
  TWithFeatures,
} from './kernel.types';

/**
 * @summary Calls a listener when the user signs out, or when another user signs in.
 * @description
 * It watches Auth, `security/auth` (or another target), and its state view. A
 * refresh of the same user, a session restored at start, and Auth stopping
 * are not sign-outs. The listener must wipe the user data of the unit: its
 * state, its persisted state, its Storage collections, its memory and its
 * processors (docs/ARCHITECTURE.md §5.1).
 * @example
 * Example 1: In a subsystem
 * ```ts
 * requires: [{ target: 'security/auth', kind: 'optional' }],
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
 * @param {string} [target='security/auth'] The full id of Auth. The default is {@linkcode AUTH_TARGET}.
 * @returns {() => void} Stops watching.
 * @throws {UnitContextError} When the unit does not declare the target in `requires`.
 * @public
 */
export function watchSignOut(
  ctx: IUnitContext<unknown>,
  listener: (reason: TSignOutReason) => void | Promise<void>,
  target: string = AUTH_TARGET,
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
 * Returns `definition` unchanged, inferring the types like
 * {@linkcode defineUnit}: `S`, `C`, the readable keys from the policy
 * (ARCHITECTURE §24.3), and the literal `id` and `features`. The kernel reads
 * the literal ids to type `kernel.controls`. Use `TControlOf<typeof subsystem>`
 * to type the control elsewhere.
 *
 * @example
 * Example 1: Declaring and typing a subsystem's control interface
 * ```ts
 * export const counter = defineSubsystem({
 *   id: 'counter',
 *   scope: 'tab',
 *   kind: 'featurized',
 *   state: { initial: { count: 0 }, policy: { count: { readable: true } } },
 *   control: (ctx) =>
 *     createControlInterface(ctx, {
 *       commands: { increment: () => ctx.state.update((s) => void s.count++) },
 *     }),
 * });
 * export type TCounterControl = TControlOf<typeof counter>;
 * ```
 *
 * @example
 * Example 2: Using the typed control interface
 * ```ts
 * const kernel = new Kernel([counter]);
 * kernel.controls.counter?.commands.increment(); // TCounterControl | undefined
 * ```
 *
 * @template S The state shape, inferred from `state.initial`.
 * @template C The control interface, inferred from `control`.
 * @template TId The literal id, inferred from `id`.
 * @template TPolicy The policy, inferred from `state.policy`. The readable keys come from it.
 * @template TFeatures The features, inferred from `features`.
 * @param {TSubsystemDraft<S, C, TId, TPolicy, TFeatures>} definition The definition.
 * @returns {TDefinedSubsystem<S, C, TId, TPolicy, TFeatures>} The same definition, with the inferred types.
 *
 * @public
 */
export function defineSubsystem<
  S extends object,
  C extends IControlInterface,
  const TId extends string = string,
  const TPolicy extends TPolicyShape<S> = Record<never, never>,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const TFeatures extends readonly IUnitDefinition<any, any>[] = readonly [],
>(
  definition: TSubsystemDraft<S, C, TId, TPolicy, TFeatures>,
): TDefinedSubsystem<S, C, TId, TPolicy, TFeatures> {
  return definition as TDefinedSubsystem<S, C, TId, TPolicy, TFeatures>;
}

/**
 * @summary Builds a control interface, with the defaults (ARCHITECTURE §24.4).
 *
 * @description
 * - `commands` is `{}` when it is not given, and so is `views`.
 * - When `views.state` is not given and the policy has a readable key,
 *   `views.state` is `ctx.state.readable`.
 * - A `views.state` that the author gives stays.
 * - When the policy has no readable key, no `state` view is added.
 *
 * The result is checked with `assertControlInterface`. The kernel does not
 * need it: a plain object from `control(ctx)` still works.
 *
 * @example
 * Example 1: Commands, and the state view that the constructor adds
 * ```ts
 * control: (ctx) =>
 *   createControlInterface(ctx, {
 *     commands: { increment: () => ctx.state.update((s) => void s.count++) },
 *   }),
 * ```
 *
 * @example
 * Example 2: Extra views next to the state view
 * ```ts
 * control: (ctx) => createControlInterface(ctx, { views: { history: history.view } }),
 * // views: { state: ctx.state.readable, history: history.view }
 * ```
 *
 * @example
 * Example 3: A unit with no readable key and no commands
 * ```ts
 * control: (ctx) => createControlInterface(ctx); // { commands: {}, views: {} }
 * ```
 *
 * @template S The state shape.
 * @template TReadable The readable keys.
 * @template TCommands The commands.
 * @template TViews The views that the author gives.
 * @param {IUnitContext<S, TReadable>} ctx The context of the unit.
 * @param {IControlParts<TCommands, TViews>} [parts] The commands and the views.
 * @returns {TControlInterfaceOf<S, TReadable, TCommands, TViews>} A new control interface.
 * @throws {ValidationError} When a command is not a function, or a view has no `getSnapshot` or `subscribe`.
 *
 * @public
 */
export function createControlInterface<
  S,
  TReadable extends keyof S,
  TCommands extends TControlCommands = Record<never, never>,
  TViews extends TControlViews = Record<never, never>,
>(
  ctx: IUnitContext<S, TReadable>,
  parts: IControlParts<TCommands, TViews> = {},
): TControlInterfaceOf<S, TReadable, TCommands, TViews> {
  const views: Record<string, unknown> = {};
  if (ctx.state.readableKeys.length > 0) views.state = ctx.state.readable;
  Object.assign(views, parts.views ?? {});
  const control = { commands: { ...(parts.commands ?? {}) }, views };
  assertControlInterface(control);
  return control as unknown as TControlInterfaceOf<S, TReadable, TCommands, TViews>;
}

/**
 * @summary Adds features to a subsystem definition. A feature cannot replace another one (ARCHITECTURE §24.5).
 *
 * @description
 * Returns a new definition with the features of `definition`, then
 * `features`. The definition does not change. A feature brings its own
 * state, processors and features. To remove a built-in feature, disable it
 * with the kernel option `disabled` (ARCHITECTURE §24.1).
 *
 * @example
 * Example 1: A probe as a feature of Global State
 * ```ts
 * const device = withFeatures(createDevice(), [probe]);
 * ```
 *
 * @example
 * Example 2: A conflict
 * ```ts
 * withFeatures(createRealtime(options), [defineUnit({ id: 'global', ... })]); // throws FeatureConflictError
 * ```
 *
 * @template TDefinition The type of the subsystem definition.
 * @template TFeatures The features to add.
 * @param {TDefinition} definition The subsystem.
 * @param {TFeatures} [features] The features to add. Without them, the definition comes back unchanged.
 * @returns {TWithFeatures<TDefinition, TFeatures>} A new definition with every feature.
 * @throws {FeatureConflictError} When a feature has the id of a feature of the subsystem, or of another added feature.
 *
 * @public
 */
export function withFeatures<
  TDefinition extends ISubsystemDefinition,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const TFeatures extends readonly IUnitDefinition<any, any>[] = readonly [],
>(definition: TDefinition, features?: TFeatures): TWithFeatures<TDefinition, TFeatures> {
  if (!features || features.length === 0)
    return definition as TWithFeatures<TDefinition, TFeatures>;
  const ids = new Set((definition.features ?? []).map((feature) => feature.id));
  for (const feature of features) {
    if (ids.has(feature.id)) throw new FeatureConflictError(definition.id, feature.id);
    ids.add(feature.id);
  }
  return {
    ...definition,
    features: [...(definition.features ?? []), ...features],
  } as TWithFeatures<TDefinition, TFeatures>;
}

/**
 * @summary Defines a group: a subsystem whose features are subsystems, its members (ARCHITECTURE §26.3).
 *
 * @description
 * Each member keeps its own scope, kind, `receive` and `subscribes`, and the
 * kernel addresses it by its full id (`state/settings`). The group has no
 * state and no control. It is `READY` while its members run, and `DEGRADED`
 * while one of them does not. It is centralized when one of its members is:
 * then it starts with the centralized subsystems, and it cannot be disabled
 * or unloaded. A featurized member can be disabled. A centralized member
 * cannot. Members are one level deep: a member cannot be a group.
 *
 * @example
 * Example 1: A group of two members
 * ```ts
 * const state = defineGroup({ id: 'state', members: [device, settings] });
 * const kernel = new Kernel([state]);
 * await kernel.start();
 * kernel.controls['state/settings']; // the control of the member
 * ```
 *
 * @example
 * Example 2: Another group needs a member of this one
 * ```ts
 * requires: [{ target: 'state/device', kind: 'optional' }],
 * ```
 *
 * @template TId The literal id of the group.
 * @template TMembers The members, inferred as a tuple.
 * @param {IGroupDraft<TId, TMembers>} draft The id, the members and the scope of the group.
 * @returns {TDefinedGroup<TId, TMembers>} The definition of the group.
 *
 * @public
 */
export function defineGroup<
  const TId extends string,
  const TMembers extends readonly ISubsystemDefinition[],
>(draft: IGroupDraft<TId, TMembers>): TDefinedGroup<TId, TMembers> {
  const centralized = draft.members.some((member) => member.kind === SUBSYSTEM_KIND.CENTRALIZED);
  return {
    id: draft.id,
    scope: draft.scope ?? SCOPE.TAB,
    kind: centralized ? SUBSYSTEM_KIND.CENTRALIZED : SUBSYSTEM_KIND.FEATURIZED,
    group: true,
    state: { initial: {} },
    features: draft.members,
    control: () => NO_CONTROL,
  };
}
