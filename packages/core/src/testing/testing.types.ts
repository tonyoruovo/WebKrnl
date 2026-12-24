/**
 * @fileoverview
 * @summary The types of the test helpers: the test clock, memory persistence, the test platform and the test Auth unit.
 * @author MathAid
 */

import type { IPacketEnvelope } from '../packet/packet.types';
import type { Kernel } from '../shared/kernel/kernel';
import type {
  IControlInterface,
  IStatePersistence,
  ISubsystemDefinition,
  IUnitHandle,
} from '../shared/kernel/kernel.types';
import type { IPersistedState } from '../state/state.types';
import type { TUnitStatus } from '../unit/unit.types';

/**
 * @summary A clock tests can move forward.
 *
 * @example
 * Example 1: Reading it
 * ```ts
 * platform.clock.now(); // 1000
 * ```
 *
 * @example
 * Example 2: Expiring packets
 * ```ts
 * platform.clock.advance(5_000);
 * ```
 *
 * @public
 */
export interface ITestClock {
  /**
   * @summary Returns the current test time, in milliseconds.
   * @description Pass it as the `now` option of the code under test.
   * @example
   * Giving the clock to a subsystem
   * ```ts
   * createLogger({ now: clock.now });
   * ```
   * @returns {number} The current time.
   */
  now(): number;
  /**
   * @summary Moves the clock forward.
   * @description Only `now` changes. Timers do not run: use fake timers for them.
   * @example
   * Letting a circuit breaker reset
   * ```ts
   * clock.advance(30_000);
   * ```
   * @param {number} ms The number of milliseconds to add.
   */
  advance(ms: number): void;
}

/**
 * @summary In-memory {@linkcode IStatePersistence} that exposes what was saved.
 *
 * @example
 * Example 1: Asserting what a unit persisted
 * ```ts
 * await platform.stop();
 * expect(persistence.saved.get('prefs')).toEqual({ version: 1, data: { theme: 'sepia' } });
 * ```
 *
 * @example
 * Example 2: Starting from saved state
 * ```ts
 * const persistence = createMemoryPersistence({ prefs: { version: 1, data: { theme: 'dark' } } });
 * ```
 *
 * @public
 */
export interface IMemoryPersistence extends IStatePersistence {
  /**
   * @summary All saved and pre-filled states, by unit id.
   * @description Tests read it to check what a unit persisted.
   */
  readonly saved: ReadonlyMap<string, IPersistedState<object>>;
}

/**
 * @summary An in-memory platform for tests.
 *
 * @description
 * Wraps a real {@linkcode Kernel} (`kernel`) and records what tests need to
 * assert: every routed envelope (`routed`) and every reported error
 * (`errors`). `clock` controls time, `settle` waits for reconciliation and
 * view notifications, and `unit` and `status` read units.
 *
 * Returned by {@linkcode createTestPlatform}.
 *
 * @example
 * Example 1: Asserting statuses
 * ```ts
 * expect(platform.status('storage')).toBe('DEGRADED');
 * expect(platform.unit('storage').lifecycle.getSnapshot().offFeatures).toEqual(['idb']);
 * ```
 *
 * @example
 * Example 2: Waiting after a runtime change
 * ```ts
 * fail(new Error('offline'));
 * await platform.settle();
 * expect(platform.status('sync')).toBe('SUSPENDED');
 * ```
 *
 * @public
 */
export interface ITestPlatform {
  /**
   * @summary The real kernel that runs the units.
   */
  readonly kernel: Kernel;
  /**
   * @summary The clock of the platform.
   */
  readonly clock: ITestClock;
  /**
   * @summary All envelopes that the router got, oldest first.
   */
  readonly routed: readonly IPacketEnvelope[];
  /**
   * @summary All errors that the kernel reported, oldest first.
   * @description The platform keeps them here instead of writing them to the console.
   */
  readonly errors: readonly {
    /**
     * @summary The error.
     */
    readonly error: unknown;
    /**
     * @summary The id of the unit that reported it.
     */
    readonly unitId: string;
  }[];
  /**
   * @summary Starts the kernel and waits until it settles.
   * @example
   * Booting the units of a test
   * ```ts
   * await platform.start();
   * ```
   * @returns {Promise<void>} Resolves after the boot.
   */
  start(): Promise<void>;
  /**
   * @summary Stops the kernel.
   * @example
   * Testing what a unit persists
   * ```ts
   * await platform.stop();
   * expect(persistence.saved.get('logger')).toBeDefined();
   * ```
   * @returns {Promise<void>} Resolves after all units are destroyed.
   */
  stop(): Promise<void>;
  /**
   * @summary Waits for the dependency reconciliation and the pending view notifications.
   * @example
   * Checking a status after a change
   * ```ts
   * fail(new Error('crash'));
   * await platform.settle();
   * ```
   * @returns {Promise<void>} Resolves when nothing is pending.
   */
  settle(): Promise<void>;
  /**
   * @summary Returns a handle on a unit.
   * @example
   * Reading a control interface
   * ```ts
   * const logger = platform.unit<LoggerControl>('logger').control!;
   * ```
   * @template C The control interface type.
   * @param {string} id The full id of the unit.
   * @returns {IUnitHandle<C>} The handle.
   */
  unit<C extends IControlInterface = IControlInterface>(id: string): IUnitHandle<C>;
  /**
   * @summary Returns the current status of a unit.
   * @example
   * Checking a status
   * ```ts
   * expect(platform.status('storage/idb')).toBe('FAILED');
   * ```
   * @param {string} id The full id of the unit.
   * @returns {TUnitStatus} The status.
   */
  status(id: string): TUnitStatus;
}

/**
 * @summary Options of {@linkcode createTestAuth}.
 * @example
 * Example 1: Consent in the same group
 * ```ts
 * const options: ITestAuthOptions = { members: [createConsent()] };
 * ```
 * @example
 * Example 2: Auth alone
 * ```ts
 * const options: ITestAuthOptions = {};
 * ```
 * @public
 */
export interface ITestAuthOptions {
  /**
   * @summary More members of the Security group, for example Crypto or Consent.
   */
  readonly members?: readonly ISubsystemDefinition[];
}

/**
 * @summary A test stand-in for Auth: the member `security/auth`, whose sign-in state the test sets.
 * @description Units that wipe user data on sign-out (`watchSignOut`,
 * docs/ARCHITECTURE.md §5.1) can be tested without `@webkrnl/security`. After
 * each call, await `platform.settle()`: views notify in batches.
 * @public
 */
export interface ITestAuth {
  /**
   * @summary The unit to give to the kernel: the group `security`, with the member `auth`.
   */
  readonly unit: ISubsystemDefinition;
  /**
   * @summary Signs a user in.
   * @example
   * Signing in
   * ```ts
   * auth.signIn('u1');
   * await platform.settle();
   * ```
   * @param {string} userId The id of the user.
   * @returns {void}
   */
  signIn(userId: string): void;
  /**
   * @summary Signs the user out.
   * @example
   * Signing out
   * ```ts
   * auth.signOut();
   * await platform.settle();
   * ```
   * @returns {void}
   */
  signOut(): void;
}
