/**
 * @fileoverview
 * @summary The test helpers of `@webkrnl/core/testing`: a test clock, memory persistence, a test platform and a test Auth unit.
 * @description The entry point `index.ts` re-exports them. Read its overview for the examples.
 * @author MathAid
 */

import type { IPacketEnvelope } from '../packet/packet.types';
import { SCOPE } from '../scope/scope.const';
import { Kernel, directRouter } from '../shared/kernel/kernel';
import { SECURITY_GROUP, SUBSYSTEM_KIND } from '../shared/kernel/kernel.const';
import type { IKernelOptions, ISubsystemDefinition } from '../shared/kernel/kernel.types';
import { defineGroup } from '../shared/kernel/kernel.utils';
import type { IPersistedState } from '../state/state.types';

import { TEST_HANDSHAKE_TIMEOUT_MS } from './testing.const';
import { TestUnitNotRunningError } from './testing.error';
import type {
  IMemoryPersistence,
  ITestAuth,
  ITestAuthOptions,
  ITestClock,
  ITestPlatform,
} from './testing.types';

/**
 * @summary Creates a {@linkcode ITestClock}.
 *
 * @example
 * Example 1: Starting at zero
 * ```ts
 * const clock = createTestClock();
 * ```
 *
 * @example
 * Example 2: Sharing a clock with the platform
 * ```ts
 * const clock = createTestClock(Date.UTC(2026, 0, 1));
 * const platform = createTestPlatform(subsystems, { clock });
 * ```
 *
 * @param {number} [start=0] The starting time in milliseconds.
 * @returns {ITestClock} The clock.
 *
 * @public
 */
export function createTestClock(start = 0): ITestClock {
  let time = start;
  return {
    now: () => time,
    advance(ms) {
      time += ms;
    },
  };
}

/**
 * @summary Creates in-memory persistence, optionally pre-filled.
 *
 * @description
 * `load` returns what is in `saved`; `save` stores a structured clone, so a
 * test cannot accidentally share references with the unit.
 *
 * @example
 * Example 1: Empty
 * ```ts
 * const persistence = createMemoryPersistence();
 * ```
 *
 * @example
 * Example 2: Pre-filled for a restore test
 * ```ts
 * const persistence = createMemoryPersistence({ auth: { version: 2, data: { user: 'ada' } } });
 * ```
 *
 * @param {Record<string, IPersistedState<object>>} [initial={}] State to load, by unit id.
 * @returns {IMemoryPersistence} The persistence.
 *
 * @public
 */
export function createMemoryPersistence(
  initial: Record<string, IPersistedState<object>> = {},
): IMemoryPersistence {
  const saved = new Map(Object.entries(initial));
  return {
    saved,
    load: (unitId) => saved.get(unitId),
    save(unitId, state) {
      saved.set(unitId, structuredClone(state));
    },
  };
}

/**
 * @summary Creates an in-memory test platform.
 *
 * @description
 * Builds a {@linkcode Kernel} with a recording direct router, deterministic
 * ids, the test clock (a new one starting at 1000, or `options.clock`), and
 * an `onError` that records errors. Any other kernel option (persistence,
 * processors, schedule, ids) can be passed through.
 *
 * The worker handshake timeout is {@linkcode TEST_HANDSHAKE_TIMEOUT_MS} for
 * processors that do not set their own (ARCHITECTURE §8.3). The dev server
 * can take more than the production 5 s to transform a worker module the
 * first time, when many browsers run tests at the same time. Give
 * `processors.handshakeTimeoutMs` to change it.
 *
 * @example
 * Example 1: Boot, assert, stop
 * ```ts
 * const platform = createTestPlatform([storage, auth]);
 * await platform.start();
 * expect(platform.status('auth')).toBe('READY');
 * await platform.stop();
 * ```
 *
 * @example
 * Example 2: Synchronous view notifications
 * ```ts
 * const platform = createTestPlatform(subsystems, { schedule: (flush) => flush() });
 * ```
 *
 * @param {readonly ISubsystemDefinition[]} subsystems The subsystems to register.
 * @param {object} [options] Kernel options except `router`, `onError` and `now`, plus an optional `clock`.
 * @returns {ITestPlatform} The platform. Call `start()` to boot it.
 * @throws {DependencyCycleError} When required dependencies form a cycle.
 *
 * @public
 */
export function createTestPlatform(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  subsystems: readonly ISubsystemDefinition<any, any>[],
  options: Omit<IKernelOptions, 'router' | 'onError' | 'now'> & {
    readonly clock?: ITestClock;
  } = {},
): ITestPlatform {
  const routed: IPacketEnvelope[] = [];
  const errors: { error: unknown; unitId: string }[] = [];
  const clock = options.clock ?? createTestClock(1_000);
  let counter = 0;

  const kernel = new Kernel(subsystems as readonly ISubsystemDefinition[], {
    ids: () => `id-${++counter}`,
    ...options,
    processors: { handshakeTimeoutMs: TEST_HANDSHAKE_TIMEOUT_MS, ...options.processors },
    now: clock.now,
    onError: (error, unitId) => errors.push({ error, unitId }),
    router: (k) => {
      const direct = directRouter(k);
      return {
        route(envelope, expectReply) {
          routed.push(envelope);
          return direct.route(envelope, expectReply);
        },
      };
    },
  });

  const settle = async () => {
    await kernel.settled();
    await Promise.resolve();
    await Promise.resolve();
  };

  return {
    kernel,
    clock,
    routed,
    errors,
    start: async () => {
      await kernel.start();
      await settle();
    },
    stop: () => kernel.stop(),
    settle,
    unit: (id) => kernel.unit(id),
    status: (id) => kernel.unit(id).lifecycle.getSnapshot().status,
  };
}

/**
 * @summary Makes a test stand-in for Auth, in a Security group: `security/auth`.
 * @description The unit is the group `security` with the member `auth`
 * (ARCHITECTURE §26.3), so units that watch `security/auth` find it. Give
 * the other members of the group to `members`, for example Consent.
 * @example
 * Example 1: Testing a sign-out wipe
 * ```ts
 * const auth = createTestAuth();
 * const platform = createTestPlatform([auth.unit, createNetwork()]);
 * await platform.start();
 * auth.signIn('u1');
 * await platform.settle();
 * auth.signOut();
 * await platform.settle();
 * ```
 * @example
 * Example 2: With Consent in the same group
 * ```ts
 * const auth = createTestAuth({ members: [createConsent()] });
 * ```
 * @param {ITestAuthOptions} [options] More members of the Security group.
 * @returns {ITestAuth} The unit and its controls.
 * @public
 */
export function createTestAuth(options: ITestAuthOptions = {}): ITestAuth {
  type Data = { status: string; user: { id: string } | null };
  let update: ((next: Data) => void) | null = null;
  const auth: ISubsystemDefinition = {
    id: SECURITY_GROUP.auth,
    scope: SCOPE.TAB,
    kind: SUBSYSTEM_KIND.FEATURIZED,
    state: {
      initial: { status: 'UNAUTHENTICATED', user: null } as Data,
      policy: { status: { readable: true }, user: { readable: true } },
    },
    init(ctx) {
      update = (next) =>
        (ctx.state as { update(fn: (s: Data) => void): void }).update((s) =>
          Object.assign(s, next),
        );
      return () => void (update = null);
    },
    control: (ctx) => ({
      commands: { accessToken: () => null },
      views: { state: ctx.state.readable },
    }),
  };
  /**
   * @throws {TestUnitNotRunningError} When the test Auth unit does not run.
   */
  const set = (next: Data) => {
    if (!update) throw new TestUnitNotRunningError('The test Auth unit does not run.');
    update(next);
  };
  const unit = defineGroup({
    id: SECURITY_GROUP.id,
    members: [auth, ...(options.members ?? [])],
  }) as ISubsystemDefinition;
  return {
    unit,
    signIn: (userId) => set({ status: 'AUTHENTICATED', user: { id: userId } }),
    signOut: () => set({ status: 'UNAUTHENTICATED', user: null }),
  };
}
