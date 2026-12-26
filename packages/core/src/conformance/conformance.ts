/**
 * @fileoverview
 * @summary The conformance suites of `@webkrnl/core`: the rules of the kernel (`KRN`) and the rules of any unit (`UNIT`).
 * @description The rules, their sources and their procedures are in `docs/CONFORMANCE.md` (ARCHITECTURE §28).
 * Each entry below has the id and the level of the document, and `pnpm check:conformance` checks that they agree.
 * @author MathAid
 */
import { Packet } from '../packet/packet';
import { EMPTY_TRAIL } from '../packet/packet.const';
import { PayloadConsumedError } from '../packet/packet.error';
import type { IFingerprintTrail } from '../packet/packet.types';
import { appendFingerprint, createEnvelope, makeFingerprint } from '../packet/packet.utils';
import { ProcessorDefinitionError } from '../processor/processor.error';
import { SCOPE } from '../scope/scope.const';
import { Kernel } from '../shared/kernel/kernel';
import { AUTH_TARGET, NO_CONTROL, SUBSYSTEM_KIND } from '../shared/kernel/kernel.const';
import {
  CentralizedDestroyError,
  CentralizedDisableError,
  DuplicateUnitError,
  FeatureConflictError,
  KernelStoppedError,
} from '../shared/kernel/kernel.error';
import { assertControlInterface, isControlInterface } from '../shared/kernel/kernel.schema';
import type {
  IControlInterface,
  ISubsystemDefinition,
  IUnitContext,
} from '../shared/kernel/kernel.types';
import { createControlInterface, watchSignOut, withFeatures } from '../shared/kernel/kernel.utils';
import { ValidationError } from '../shared/shared.error';
import { sleep } from '../shared/shared.io';
import type { IView } from '../state/state.types';
import { createMemoryPersistence, createTestAuth, createTestPlatform } from '../testing/testing';
import type { ITestPlatform } from '../testing/testing.types';
import { LateBinding } from '../unit/unit';
import { DependencyCycleError } from '../unit/unit.error';
import type { IUnitDefinition, TSignOutReason } from '../unit/unit.types';

import { CONFORMANCE_SUITE } from './conformance.const';
import { RuleFailedError, RuleSkippedError } from './conformance.error';
import type {
  IConformanceReport,
  IConformanceRule,
  IConformanceRunOptions,
  IUnitConformanceOptions,
} from './conformance.types';
import { assertRule, runConformanceRules, sameData } from './conformance.utils';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
type TAnySubsystem = ISubsystemDefinition<any, any>;

/** A small subsystem of the Tab scope for the kernel rules. */
function sub(id: string, extra: Partial<TAnySubsystem> = {}): TAnySubsystem {
  return {
    id,
    scope: SCOPE.TAB,
    kind: SUBSYSTEM_KIND.FEATURIZED,
    state: { initial: {} },
    control: () => NO_CONTROL,
    ...extra,
  };
}

/** A small feature for the kernel rules. */
function feat(id: string, extra: Partial<IUnitDefinition> = {}): IUnitDefinition {
  return { id, state: { initial: {} }, control: () => NO_CONTROL, ...extra };
}

/** A subsystem with a readable counter `n` and the commands `set` and `burst`. */
function counter(id = 'counter', extra: Partial<TAnySubsystem> = {}): TAnySubsystem {
  return sub(id, {
    state: {
      initial: { n: 0, items: [] as number[], secret: 0 },
      policy: {
        n: { readable: true, persisted: true },
        items: { readable: true },
      },
    },
    control: (ctx: IUnitContext<{ n: number; items: number[]; secret: number }, 'n' | 'items'>) =>
      createControlInterface(ctx, {
        commands: {
          set: (n: number) =>
            ctx.state.update((s) => {
              s.n = n;
              s.secret = n;
            }),
          burst: () => {
            for (let i = 1; i <= 3; i++) ctx.state.update((s) => void (s.n += 1));
          },
          push: (item: number) => ctx.state.update((s) => void s.items.push(item)),
          secret: () => ctx.state.get().secret,
        },
      }),
    ...extra,
  });
}

type TCounterControl = IControlInterface & {
  readonly commands: {
    set(n: number): void;
    burst(): void;
    push(item: number): void;
    secret(): number;
  };
  readonly views: { readonly state: IView<{ n: number; items: number[] }> };
};

/** Starts a test platform, runs `body`, and stops the platform. */
async function withPlatform<T>(
  subsystems: readonly TAnySubsystem[],
  options: Parameters<typeof createTestPlatform>[1],
  body: (platform: ITestPlatform) => T | Promise<T>,
): Promise<T> {
  const platform = createTestPlatform(subsystems, options);
  await platform.start();
  try {
    return await body(platform);
  } finally {
    await platform.stop();
  }
}

/**
 * @summary Expects `work` to throw an instance of `type`.
 * @throws {RuleFailedError} When `work` throws another error, or nothing.
 * @internal
 */
async function expectThrow(
  work: () => unknown,
  type: abstract new (...args: never[]) => Error,
  what: string,
): Promise<void> {
  try {
    await work();
  } catch (error) {
    assertRule(
      error instanceof type,
      `${what} threw ${(error as Error)?.name ?? String(error)}, not ${type.name}.`,
    );
    return;
  }
  throw new RuleFailedError(`${what} did not throw ${type.name}.`);
}

const statusOf = (platform: ITestPlatform, id: string) => platform.status(id);

/** The rules of the kernel, built on first use. */
let kernelRuleList: readonly IConformanceRule[] | undefined;

/**
 * @summary Returns the rules of the kernel, in the order of `docs/CONFORMANCE.md`.
 * @returns {readonly IConformanceRule[]} The rules.
 * @internal
 */
function kernelRules(): readonly IConformanceRule[] {
  return (kernelRuleList ??= buildKernelRules());
}

/**
 * @summary Builds the rules of the kernel.
 * @returns {readonly IConformanceRule[]} The rules.
 * @internal
 */
function buildKernelRules(): readonly IConformanceRule[] {
  return [
    // Lifecycle (ARCHITECTURE §3, §4)
    {
      id: 'KRN-01',
      level: 'must',
      title:
        'A unit with a missing required dependency stays UNINITIALIZED and names it in waitingFor.',
      run: () =>
        withPlatform([sub('user', { requires: [{ target: 'missing' }] })], {}, (p) => {
          const s = p.unit('user').lifecycle.getSnapshot();
          assertRule(s.status === 'UNINITIALIZED', `The status is ${s.status}.`);
          assertRule(
            s.waitingFor.includes('missing'),
            `waitingFor is [${s.waitingFor.join(', ')}].`,
          );
        }),
    },
    {
      id: 'KRN-02',
      level: 'must',
      title: 'A unit whose dependencies are met is READY after the start.',
      run: () =>
        withPlatform([sub('base'), sub('user', { requires: [{ target: 'base' }] })], {}, (p) => {
          assertRule(statusOf(p, 'base') === 'READY', `base is ${statusOf(p, 'base')}.`);
          assertRule(statusOf(p, 'user') === 'READY', `user is ${statusOf(p, 'user')}.`);
        }),
    },
    {
      id: 'KRN-03',
      level: 'must',
      title: 'A unit whose init throws is FAILED, and the kernel reports the error.',
      run: () =>
        withPlatform(
          [
            sub('broken', {
              init: () => {
                throw new Error('init failed on purpose');
              },
            }),
          ],
          {},
          (p) => {
            assertRule(
              statusOf(p, 'broken') === 'FAILED',
              `The status is ${statusOf(p, 'broken')}.`,
            );
            assertRule(
              p.errors.some((e) => e.unitId === 'broken'),
              'The kernel reported no error for the unit.',
            );
          },
        ),
    },
    {
      id: 'KRN-04',
      level: 'must',
      title:
        'A failed feature makes its parent DEGRADED, not FAILED, and the parent lists it in offFeatures.',
      run: () =>
        withPlatform(
          [
            sub('parent', {
              features: [
                feat('bad', {
                  init: () => {
                    throw new Error('feature failed on purpose');
                  },
                }),
                feat('good'),
              ],
            }),
          ],
          {},
          (p) => {
            const s = p.unit('parent').lifecycle.getSnapshot();
            assertRule(s.status === 'DEGRADED', `The parent is ${s.status}.`);
            assertRule(
              s.offFeatures.includes('bad'),
              `offFeatures is [${s.offFeatures.join(', ')}].`,
            );
            assertRule(
              statusOf(p, 'parent/good') === 'READY',
              `The other feature is ${statusOf(p, 'parent/good')}.`,
            );
          },
        ),
    },
    {
      id: 'KRN-05',
      level: 'must',
      title: 'The kernel calls the disposers in the reverse order of the initialization.',
      async run() {
        const log: string[] = [];
        const track = (id: string) => () => {
          log.push(`init ${id}`);
          return () => void log.push(`dispose ${id}`);
        };
        await withPlatform(
          [
            sub('a', { init: track('a'), features: [feat('f', { init: track('a/f') })] }),
            sub('b', { requires: [{ target: 'a' }], init: track('b') }),
          ],
          {},
          () => undefined,
        );
        const inits = log.filter((l) => l.startsWith('init')).map((l) => l.slice(5));
        const disposals = log.filter((l) => l.startsWith('dispose')).map((l) => l.slice(8));
        assertRule(
          sameData(disposals, [...inits].reverse()),
          `Init order [${inits.join(', ')}], dispose order [${disposals.join(', ')}].`,
        );
      },
    },
    {
      id: 'KRN-06',
      level: 'must',
      title:
        'suspend moves a running unit to SUSPENDED and keeps its state, and resume makes it READY.',
      run: () =>
        withPlatform([counter()], {}, async (p) => {
          const handle = p.unit<TCounterControl>('counter');
          handle.control!.commands.set(5);
          await p.settle();
          await handle.suspend('test');
          await p.settle();
          assertRule(
            statusOf(p, 'counter') === 'SUSPENDED',
            `The status is ${statusOf(p, 'counter')}.`,
          );
          await handle.resume();
          await p.settle();
          assertRule(
            statusOf(p, 'counter') === 'READY',
            `After resume: ${statusOf(p, 'counter')}.`,
          );
          const n = p.unit<TCounterControl>('counter').control!.views.state.getSnapshot().n;
          assertRule(n === 5, `The state is n = ${n}, not 5.`);
        }),
    },
    {
      id: 'KRN-07',
      level: 'must',
      title: 'A centralized subsystem refuses disable, destroy and unload on request.',
      run: () =>
        withPlatform([sub('central', { kind: SUBSYSTEM_KIND.CENTRALIZED })], {}, async (p) => {
          await expectThrow(() => p.unit('central').disable(), CentralizedDisableError, 'disable');
          await expectThrow(() => p.unit('central').destroy(), CentralizedDestroyError, 'destroy');
          await expectThrow(() => p.kernel.unload('central'), CentralizedDestroyError, 'unload');
          assertRule(
            statusOf(p, 'central') === 'READY',
            `The status is ${statusOf(p, 'central')}.`,
          );
        }),
    },
    {
      id: 'KRN-08',
      level: 'must',
      title: 'Centralized subsystems start before featurized subsystems.',
      async run() {
        const order: string[] = [];
        const track = (id: string, kind: 'centralized' | 'featurized') =>
          sub(id, { kind, init: () => void order.push(id) });
        await withPlatform(
          [track('app', 'featurized'), track('queue', 'centralized'), track('ui', 'featurized')],
          {},
          () => undefined,
        );
        assertRule(order[0] === 'queue', `The start order is [${order.join(', ')}].`);
      },
    },
    // State and views (ARCHITECTURE §5, §6.1)
    {
      id: 'KRN-09',
      level: 'must',
      title: 'A caller cannot change the state of a unit through a snapshot.',
      run: () =>
        withPlatform([counter()], {}, async (p) => {
          const control = p.unit<TCounterControl>('counter').control!;
          control.commands.push(1);
          await p.settle();
          const snapshot = control.views.state.getSnapshot();
          try {
            (snapshot as { n: number }).n = 99;
            (snapshot.items as number[]).push(99);
          } catch {
            // A frozen snapshot throws in strict mode. That conforms.
          }
          await p.settle();
          control.commands.burst(); // a new snapshot from the state of the unit
          await p.settle();
          const fresh = control.views.state.getSnapshot();
          assertRule(
            fresh.n === 3 && sameData(fresh.items, [1]),
            `The state changed through a snapshot: n = ${fresh.n - 3}, items = [${fresh.items.join(', ')}].`,
          );
        }),
    },
    {
      id: 'KRN-10',
      level: 'must',
      title: 'The readable view shows only the keys that the policy marks readable.',
      run: () =>
        withPlatform([counter()], {}, (p) => {
          const keys = Object.keys(
            p.unit<TCounterControl>('counter').control!.views.state.getSnapshot(),
          );
          assertRule(
            sameData(keys.sort(), ['items', 'n']),
            `The view has the keys [${keys.join(', ')}].`,
          );
        }),
    },
    {
      id: 'KRN-11',
      level: 'must',
      title:
        'A snapshot keeps its identity while the value does not change, and gets a new one after a change.',
      run: () =>
        withPlatform([counter()], {}, async (p) => {
          const control = p.unit<TCounterControl>('counter').control!;
          const first = control.views.state.getSnapshot();
          assertRule(first === control.views.state.getSnapshot(), 'Two reads gave two objects.');
          control.commands.set(1);
          await p.settle();
          const second = control.views.state.getSnapshot();
          assertRule(
            second !== first && second.n === 1,
            'The snapshot did not change after a change.',
          );
        }),
    },
    {
      id: 'KRN-12',
      level: 'must',
      title: 'A view notifies once for the changes of one task.',
      run: () =>
        withPlatform([counter()], {}, async (p) => {
          const control = p.unit<TCounterControl>('counter').control!;
          let calls = 0;
          const stop = control.views.state.subscribe(() => void calls++);
          control.commands.burst(); // three changes in one task
          await p.settle();
          stop();
          assertRule(calls === 1, `The listener ran ${calls} times.`);
        }),
    },
    {
      id: 'KRN-13',
      level: 'must',
      title: 'Subscribing to a view calls no listener and changes no state.',
      run: () =>
        withPlatform([counter()], {}, async (p) => {
          const control = p.unit<TCounterControl>('counter').control!;
          const before = control.views.state.getSnapshot();
          let calls = 0;
          const stop = control.views.state.subscribe(() => void calls++);
          await p.settle();
          stop();
          assertRule(calls === 0, `The listener ran ${calls} times.`);
          assertRule(control.views.state.getSnapshot() === before, 'The snapshot changed.');
        }),
    },
    // Persistence (ARCHITECTURE §5)
    {
      id: 'KRN-14',
      level: 'must',
      title:
        'The kernel saves the persisted keys after a change and at the stop, and only those keys.',
      async run() {
        const persistence = createMemoryPersistence();
        const platform = createTestPlatform([counter()], { persistence });
        await platform.start();
        platform.unit<TCounterControl>('counter').control!.commands.set(4);
        await platform.settle();
        // The kernel saves in a later task, once for the changes of one task.
        await sleep(20);
        const afterChange = persistence.saved.get('counter')?.data as { n?: number } | undefined;
        await platform.stop();
        const atStop = persistence.saved.get('counter')?.data as { n?: number } | undefined;
        assertRule(afterChange?.n === 4, 'The kernel did not save the change before the stop.');
        assertRule(atStop?.n === 4, 'The kernel did not save the state at the stop.');
        const keys = Object.keys(atStop);
        assertRule(sameData(keys, ['n']), `The saved keys are [${keys.join(', ')}].`);
      },
    },
    {
      id: 'KRN-15',
      level: 'must',
      title:
        'The kernel restores the persisted keys of the same version, and ignores another version.',
      async run() {
        const read = async (version: number) => {
          const persistence = createMemoryPersistence({ counter: { version, data: { n: 7 } } });
          return withPlatform(
            [counter()],
            { persistence },
            (p) => p.unit<TCounterControl>('counter').control!.views.state.getSnapshot().n,
          );
        };
        const same = await read(1);
        const other = await read(2);
        assertRule(same === 7, `With the same version, n = ${same}, not 7.`);
        assertRule(other === 0, `With another version, n = ${other}, not 0.`);
      },
    },
    // Control interface (ARCHITECTURE §6, §24.4)
    {
      id: 'KRN-16',
      level: 'must',
      title:
        'createControlInterface adds views.state when the policy has a readable key, and no state view when it has none.',
      run: () =>
        withPlatform(
          [
            counter(),
            sub('plain', {
              state: { initial: { hidden: 1 } },
              control: (ctx) => createControlInterface(ctx, {}),
            }),
          ],
          {},
          (p) => {
            const withKey = p.unit('counter').control!.views;
            const without = p.unit('plain').control!.views;
            assertRule(
              'state' in withKey,
              'The control of a unit with a readable key has no state view.',
            );
            assertRule(
              !('state' in without),
              'The control of a unit with no readable key has a state view.',
            );
          },
        ),
    },
    {
      id: 'KRN-17',
      level: 'must',
      title:
        'assertControlInterface refuses a command that is not a function and a view that is not a view.',
      async run() {
        await expectThrow(
          () => assertControlInterface({ commands: { go: 1 }, views: {} }),
          ValidationError,
          'A command that is a number',
        );
        await expectThrow(
          () =>
            assertControlInterface({ commands: {}, views: { state: { getSnapshot: () => 1 } } }),
          ValidationError,
          'A view without subscribe',
        );
        assertRule(isControlInterface(NO_CONTROL), 'NO_CONTROL is not a control interface.');
      },
    },
    // Dependencies (ARCHITECTURE §7)
    {
      id: 'KRN-18',
      level: 'must',
      title: 'The kernel refuses a cycle of required dependencies.',
      run: () =>
        expectThrow(
          () =>
            new Kernel([
              sub('a', { requires: [{ target: 'b' }] }),
              sub('b', { requires: [{ target: 'a' }] }),
            ]),
          DependencyCycleError,
          'A cycle between a and b',
        ),
    },
    {
      id: 'KRN-19',
      level: 'must',
      title: 'Two subsystems can need each other when their features have no cycle.',
      run: () =>
        withPlatform(
          [
            sub('net', { features: [feat('interceptor', { requires: [{ target: 'auth' }] })] }),
            sub('auth', { requires: [{ target: 'net' }] }),
          ],
          {},
          (p) => {
            for (const id of ['net', 'net/interceptor', 'auth']) {
              assertRule(statusOf(p, id) === 'READY', `${id} is ${statusOf(p, id)}.`);
            }
          },
        ),
    },
    {
      id: 'KRN-20',
      level: 'must',
      title:
        'A dependency that becomes READY starts the waiting unit, and one that leaves READY suspends the units that need it.',
      run: () =>
        withPlatform([sub('user', { requires: [{ target: 'cache' }] })], {}, async (p) => {
          await p.kernel.load(sub('cache'));
          await p.settle();
          assertRule(
            statusOf(p, 'user') === 'READY',
            `After the load, user is ${statusOf(p, 'user')}.`,
          );
          await p.unit('cache').suspend('test');
          await p.settle();
          assertRule(
            statusOf(p, 'user') === 'SUSPENDED',
            `After the suspend of cache, user is ${statusOf(p, 'user')}.`,
          );
          await p.unit('cache').resume();
          await p.settle();
          assertRule(
            statusOf(p, 'user') === 'READY',
            `After the resume, user is ${statusOf(p, 'user')}.`,
          );
        }),
    },
    {
      id: 'KRN-21',
      level: 'must',
      title:
        'A missing required dependency of a feature turns off only that feature, and its parent is DEGRADED.',
      run: () =>
        withPlatform(
          [
            sub('parent', {
              features: [feat('needy', { requires: [{ target: 'missing' }] }), feat('other')],
            }),
          ],
          {},
          (p) => {
            assertRule(
              statusOf(p, 'parent') === 'DEGRADED',
              `The parent is ${statusOf(p, 'parent')}.`,
            );
            assertRule(
              statusOf(p, 'parent/needy') === 'UNINITIALIZED',
              `The feature is ${statusOf(p, 'parent/needy')}.`,
            );
            assertRule(
              statusOf(p, 'parent/other') === 'READY',
              `The other feature is ${statusOf(p, 'parent/other')}.`,
            );
          },
        ),
    },
    {
      id: 'KRN-22',
      level: 'must',
      title: 'ctx.watch tells a unit when an optional dependency starts and when it stops.',
      async run() {
        const seen: string[] = [];
        await withPlatform(
          [
            sub('watcher', {
              requires: [{ target: 'dep', kind: 'optional' }],
              init: (ctx) => ctx.watch('dep', (control) => void seen.push(control ? 'up' : 'down')),
            }),
          ],
          {},
          async (p) => {
            await p.kernel.load(sub('dep'));
            await p.settle();
            await p.kernel.unload('dep');
            await p.settle();
          },
        );
        assertRule(
          seen.includes('up') && seen.at(-1) === 'down',
          `The watcher saw [${seen.join(', ')}].`,
        );
      },
    },
    {
      id: 'KRN-23',
      level: 'must',
      title:
        'LateBinding keeps writes until bind, gives them in order, and drops the oldest when full.',
      async run() {
        const binding = new LateBinding<number>({ capacity: 2 });
        for (const n of [1, 2, 3]) await binding.write(n);
        const got: number[] = [];
        await binding.bind((n) => void got.push(n));
        await binding.write(4);
        assertRule(sameData(got, [2, 3, 4]), `The sink got [${got.join(', ')}].`);
        assertRule(binding.dropped === 1, `dropped is ${binding.dropped}, not 1.`);
      },
    },
    // Switch off, load and unload (ARCHITECTURE §24)
    {
      id: 'KRN-24',
      level: 'must',
      title:
        'disable makes a unit DISABLED and suspends the units that need it, and enable starts both again.',
      run: () =>
        withPlatform(
          [sub('base'), sub('user', { requires: [{ target: 'base' }] })],
          {},
          async (p) => {
            await p.unit('base').disable('test');
            await p.settle();
            assertRule(statusOf(p, 'base') === 'DISABLED', `base is ${statusOf(p, 'base')}.`);
            assertRule(statusOf(p, 'user') === 'SUSPENDED', `user is ${statusOf(p, 'user')}.`);
            await p.unit('base').enable();
            await p.settle();
            assertRule(
              statusOf(p, 'base') === 'READY',
              `After enable, base is ${statusOf(p, 'base')}.`,
            );
            assertRule(
              statusOf(p, 'user') === 'READY',
              `After enable, user is ${statusOf(p, 'user')}.`,
            );
          },
        ),
    },
    {
      id: 'KRN-25',
      level: 'must',
      title: 'A disabled feature does not make its parent DEGRADED, and it is not in offFeatures.',
      run: () =>
        withPlatform([sub('parent', { features: [feat('extra')] })], {}, async (p) => {
          await p.unit('parent/extra').disable('test');
          await p.settle();
          const s = p.unit('parent').lifecycle.getSnapshot();
          assertRule(s.status === 'READY', `The parent is ${s.status}.`);
          assertRule(s.offFeatures.length === 0, `offFeatures is [${s.offFeatures.join(', ')}].`);
        }),
    },
    {
      id: 'KRN-26',
      level: 'must',
      title: 'A unit in the kernel option disabled does not start.',
      async run() {
        let started = false;
        await withPlatform(
          [sub('off', { init: () => void (started = true) })],
          { disabled: ['off'] },
          (p) => {
            assertRule(statusOf(p, 'off') === 'DISABLED', `The status is ${statusOf(p, 'off')}.`);
          },
        );
        assertRule(!started, 'The init of the unit ran.');
      },
    },
    {
      id: 'KRN-27',
      level: 'must',
      title:
        'load starts a subsystem in a running kernel, and a load with an id in use throws DuplicateUnitError.',
      run: () =>
        withPlatform([sub('first')], {}, async (p) => {
          await p.kernel.load(sub('late'));
          await p.settle();
          assertRule(statusOf(p, 'late') === 'READY', `The loaded unit is ${statusOf(p, 'late')}.`);
          const before = p.kernel.unitIds.length;
          await expectThrow(
            () => p.kernel.load(sub('first')),
            DuplicateUnitError,
            'A second "first"',
          );
          assertRule(p.kernel.unitIds.length === before, 'The failed load changed the kernel.');
        }),
    },
    {
      id: 'KRN-28',
      level: 'must',
      title: 'unload destroys a subsystem and frees its id for a new load.',
      run: () =>
        withPlatform([sub('temp')], {}, async (p) => {
          await p.kernel.unload('temp');
          assertRule(!p.kernel.has('temp'), 'The kernel still has the unit.');
          await p.kernel.load(sub('temp'));
          await p.settle();
          assertRule(statusOf(p, 'temp') === 'READY', `The new unit is ${statusOf(p, 'temp')}.`);
        }),
    },
    {
      id: 'KRN-29',
      level: 'must',
      title: 'load after stop throws KernelStoppedError.',
      async run() {
        const platform = createTestPlatform([sub('only')]);
        await platform.start();
        await platform.stop();
        await expectThrow(
          () => platform.kernel.load(sub('late')),
          KernelStoppedError,
          'load after stop',
        );
      },
    },
    {
      id: 'KRN-30',
      level: 'must',
      title: 'withFeatures refuses a feature with the id of a feature that the subsystem has.',
      run: () =>
        expectThrow(
          () => withFeatures(sub('parent', { features: [feat('x')] }), [feat('x')]),
          FeatureConflictError,
          'A second feature "x"',
        ),
    },
    // Packets (ARCHITECTURE §9, §11.2)
    {
      id: 'KRN-31',
      level: 'must',
      title: 'A payload is read once for each delivery: a second take throws PayloadConsumedError.',
      async run() {
        const packet = new Packet(
          createEnvelope({ eventId: 'e', payload: { n: 1 } }, { source: 's', scope: SCOPE.TAB }),
        );
        assertRule(sameData(packet.take(), { n: 1 }), 'The first take did not give the payload.');
        await expectThrow(() => packet.take(), PayloadConsumedError, 'A second take');
      },
    },
    {
      id: 'KRN-32',
      level: 'must',
      title: 'A trail keeps the first and the last fingerprints, and counts the others in dropped.',
      run() {
        let trail: IFingerprintTrail = EMPTY_TRAIL;
        for (let i = 0; i < 10; i++) {
          trail = appendFingerprint(trail, makeFingerprint('s', `a${i}`, { timestamp: i }), {
            head: 2,
            tail: 3,
          });
        }
        const names = trail.entries.map((e) => e.actionName);
        assertRule(
          sameData(names, ['a0', 'a1', 'a7', 'a8', 'a9']),
          `The trail is [${names.join(', ')}].`,
        );
        assertRule(trail.dropped === 5, `dropped is ${trail.dropped}, not 5.`);
      },
    },
    {
      id: 'KRN-33',
      level: 'must',
      title:
        'A broadcast reaches each running subscriber of its event, and each one reads its own copy of the payload.',
      async run() {
        const got: Record<string, unknown> = {};
        const listener = (id: string) =>
          sub(id, {
            subscribes: ['e'],
            receive(packet) {
              const payload = packet.take() as { n: number };
              got[id] = payload.n;
              payload.n = 99;
            },
          });
        await withPlatform([listener('a'), listener('b')], {}, async (p) => {
          await p.kernel.broadcast(
            createEnvelope(
              { eventId: 'e', payload: { n: 1 } },
              { source: 'src', scope: SCOPE.TAB },
            ),
          );
        });
        assertRule(got.a === 1 && got.b === 1, `The subscribers got a = ${got.a}, b = ${got.b}.`);
      },
    },
    {
      id: 'KRN-34',
      level: 'must',
      title: 'A request to one subsystem returns the reply of its receive.',
      run: () =>
        withPlatform(
          [sub('target', { receive: (packet) => `got ${String(packet.take())}` })],
          {},
          async (p) => {
            const reply = await p.kernel.deliver(
              createEnvelope(
                { eventId: 'e', payload: 'x', target: 'target' },
                { source: 'src', scope: SCOPE.TAB },
              ),
            );
            assertRule(reply === 'got x', `The reply is ${String(reply)}.`);
          },
        ),
    },
    // Sign-out (ARCHITECTURE §5.1)
    {
      id: 'KRN-35',
      level: 'must',
      title:
        'watchSignOut reports a sign-out and a change of user, and nothing for a refresh of the same user.',
      async run() {
        const reasons: TSignOutReason[] = [];
        const auth = createTestAuth();
        await withPlatform(
          [
            auth.unit,
            sub('cache', {
              requires: [{ target: AUTH_TARGET, kind: 'optional' }],
              init: (ctx) => watchSignOut(ctx, (reason) => void reasons.push(reason)),
            }),
          ],
          {},
          async (p) => {
            const step = async (action: () => void) => {
              action();
              await p.settle();
            };
            await step(() => auth.signIn('u1'));
            await step(() => auth.signIn('u1')); // a refresh
            await step(() => auth.signIn('u2'));
            await step(() => auth.signOut());
          },
        );
        assertRule(
          sameData(reasons, ['user-changed', 'sign-out']),
          `The reasons are [${reasons.join(', ')}].`,
        );
      },
    },
    // Processors (ARCHITECTURE §8)
    {
      id: 'KRN-36',
      level: 'must',
      title: 'The kernel refuses a processor whose hosts do not end with virtual.',
      run: () =>
        expectThrow(
          () =>
            new Kernel([
              sub('worker-only', {
                processors: [
                  {
                    id: 'p',
                    job: 'sink',
                    hosts: ['dedicated'],
                    load: async () => ({ handle: (m: unknown) => m }),
                    dedicated: () => {
                      throw new Error('not used');
                    },
                  },
                ],
              }),
            ]),
          ProcessorDefinitionError,
          'A processor without virtual',
        ),
    },
    {
      id: 'KRN-37',
      level: 'must',
      title:
        'A processor whose worker cannot start runs on the virtual host, and its view records the failover.',
      async run() {
        let status:
          (() => { host: string | null; failovers: readonly { trigger: string }[] }) | undefined;
        await withPlatform(
          [
            sub('work', {
              processors: [
                {
                  id: 'p',
                  job: 'sink',
                  hosts: ['dedicated', 'virtual'],
                  load: async () => ({ handle: (m: unknown) => m }),
                  dedicated: () => {
                    throw new Error('This worker cannot start, on purpose.');
                  },
                },
              ],
              init: (ctx) => {
                const handle = ctx.processor('p');
                status = () => handle.status.getSnapshot();
              },
            }),
          ],
          {},
          async (p) => {
            await p.settle();
            const s = status?.();
            assertRule(s?.host === 'virtual', `The host is ${s?.host ?? 'unknown'}.`);
            assertRule(
              s.failovers.some((f) => f.trigger === 'unavailable'),
              `The failovers are [${s.failovers.map((f) => f.trigger).join(', ')}].`,
            );
          },
        );
      },
    },
  ];
}

/**
 * @summary Runs the rules of the kernel (`KRN`) against the kernel of this package.
 *
 * @description
 * The suite boots small units of its own with {@linkcode createTestPlatform}, so it needs no browser. A fork
 * of `@webkrnl/core` runs it to check its kernel. Each rule has the id and the procedure of
 * `docs/CONFORMANCE.md`.
 *
 * @example
 * Example 1: In a test
 * ```ts
 * const report = await runKernelConformance();
 * expect(report.results.filter((r) => r.outcome === 'fail')).toEqual([]);
 * ```
 *
 * @example
 * Example 2: Two rules only
 * ```ts
 * const report = await runKernelConformance({ only: ['KRN-01', 'KRN-02'] });
 * ```
 *
 * @param {IConformanceRunOptions} [options] Which rules to run, and the time limit of each one.
 * @returns {Promise<IConformanceReport>} The report, one result for each rule.
 * @public
 */
export function runKernelConformance(
  options: IConformanceRunOptions = {},
): Promise<IConformanceReport> {
  return runConformanceRules(CONFORMANCE_SUITE.KERNEL, kernelRules(), options);
}

/**
 * @summary Builds the rules of a unit (`UNIT`) for one definition.
 * @internal
 */
function unitRules(
  definition: TAnySubsystem,
  options: IUnitConformanceOptions,
): IConformanceRule[] {
  const id = definition.id;
  const others = options.with ?? [];
  const centralized = definition.kind === SUBSYSTEM_KIND.CENTRALIZED;
  const policy = (definition.state.policy ?? {}) as Record<
    string,
    { readable?: boolean; persisted?: boolean } | undefined
  >;
  const readable = Object.keys(policy).filter((key) => policy[key]?.readable === true);
  const persisted = Object.keys(policy).filter((key) => policy[key]?.persisted === true);
  const initial = definition.state.initial as Record<string, unknown>;
  const userData = options.userData ?? [];
  const hasAuth = others.some((unit) => unit.id === AUTH_TARGET.split('/')[0]);

  const boot = async <T>(
    body: (platform: ITestPlatform) => T | Promise<T>,
    extra: {
      persistence?: ReturnType<typeof createMemoryPersistence>;
      units?: TAnySubsystem[];
    } = {},
  ) =>
    withPlatform(
      [...(extra.units ?? []), ...others, definition],
      { persistence: extra.persistence },
      body,
    );
  const controlOf = (platform: ITestPlatform) => {
    const control = platform.unit(id).control;
    assertRule(
      control !== undefined,
      `The unit has no control. Its status is ${platform.status(id)}.`,
    );
    return control;
  };
  const stateView = (control: IControlInterface) =>
    (control.views as Record<string, IView<Record<string, unknown>> | undefined>).state;
  const pick = (snapshot: Record<string, unknown>, keys: readonly string[]) =>
    Object.fromEntries(keys.map((key) => [key, snapshot[key]]));
  /**
   * @summary Returns the seed of the options.
   * @throws {RuleSkippedError} When the options have no seed.
   */
  const needSeed = () => {
    if (!options.seed) throw new RuleSkippedError('Give the option seed to run this rule.');
    return options.seed;
  };
  /**
   * @summary Returns the seed when the options name the keys of the user data.
   * @throws {RuleSkippedError} When the options have no userData or no seed.
   */
  const needUserData = () => {
    if (userData.length === 0) {
      throw new RuleSkippedError('Give the option userData (with seed) to run this rule.');
    }
    return needSeed();
  };

  return [
    {
      id: 'UNIT-01',
      level: 'must',
      title: 'The kernel accepts the definition.',
      run() {
        new Kernel([...others, definition] as readonly ISubsystemDefinition[], { routes: null });
      },
    },
    {
      id: 'UNIT-02',
      level: 'must',
      title: 'The initial state survives structuredClone with the same value.',
      run() {
        let copy: unknown;
        try {
          copy = structuredClone(initial);
        } catch (error) {
          throw new RuleFailedError(`structuredClone failed: ${(error as Error).message}`);
        }
        assertRule(sameData(copy, initial), 'The copy of the initial state is not the same.');
      },
    },
    {
      id: 'UNIT-03',
      level: 'must',
      title: 'After the start the unit is READY, or DEGRADED with the features that are off.',
      run: () =>
        boot((p) => {
          const s = p.unit(id).lifecycle.getSnapshot();
          if (s.status === 'READY') return 'READY';
          assertRule(
            s.status === 'DEGRADED' && s.offFeatures.length > 0,
            `The status is ${s.status}${s.reason ? ` (${s.reason})` : ''}${
              s.waitingFor.length ? `, waiting for ${s.waitingFor.join(', ')}` : ''
            }.`,
          );
          return `DEGRADED, off: ${s.offFeatures.join(', ')}`;
        }),
    },
    {
      id: 'UNIT-04',
      level: 'must',
      title: 'The control of the unit is a control interface.',
      run: () =>
        boot((p) => {
          assertRule(isControlInterface(controlOf(p)), 'isControlInterface is false.');
        }),
    },
    {
      id: 'UNIT-05',
      level: 'must',
      title: 'Each view keeps the identity of its snapshot while nothing changes.',
      run: () =>
        boot(async (p) => {
          await p.settle();
          const views = Object.entries(controlOf(p).views as Record<string, IView<unknown>>);
          for (const [name, view] of views) {
            assertRule(
              view.getSnapshot() === view.getSnapshot(),
              `The view ${name} gave two objects.`,
            );
          }
          return `${views.length} view(s)`;
        }),
    },
    {
      id: 'UNIT-06',
      level: 'must',
      title: 'The state view shows no key of the state that the policy does not mark readable.',
      run: () =>
        boot((p) => {
          const view = stateView(controlOf(p));
          if (!view) return 'The unit has no state view.';
          const hidden = Object.keys(view.getSnapshot()).filter(
            (key) => Object.hasOwn(initial, key) && !readable.includes(key),
          );
          assertRule(
            hidden.length === 0,
            `The state view shows the private keys [${hidden.join(', ')}].`,
          );
          return undefined;
        }),
    },
    {
      id: 'UNIT-07',
      level: 'must',
      title: 'Subscribing to a view calls no listener and changes no snapshot.',
      run: () =>
        boot(async (p) => {
          await p.settle();
          for (const [name, view] of Object.entries(
            controlOf(p).views as Record<string, IView<unknown>>,
          )) {
            const before = view.getSnapshot();
            let calls = 0;
            const stop = view.subscribe(() => void calls++);
            assertRule(
              typeof stop === 'function',
              `subscribe of ${name} did not return a function.`,
            );
            await p.settle();
            stop();
            assertRule(calls === 0, `The view ${name} called its listener ${calls} times.`);
            assertRule(view.getSnapshot() === before, `The view ${name} changed.`);
          }
        }),
    },
    {
      id: 'UNIT-08',
      level: 'must',
      title:
        'After the stop the unit is DESTROYED, and its persisted state is saved without an error.',
      async run() {
        const persistence = createMemoryPersistence();
        const platform = createTestPlatform([...others, definition], { persistence });
        await platform.start();
        const errorsBefore = platform.errors.length;
        await platform.stop();
        const status = platform.status(id);
        assertRule(status === 'DESTROYED', `The status is ${status}.`);
        const stopErrors = platform.errors
          .slice(errorsBefore)
          .filter((e) => e.unitId.startsWith(id));
        assertRule(
          stopErrors.length === 0,
          `The stop reported: ${stopErrors.map((e) => (e.error as Error)?.message ?? String(e.error)).join('; ')}`,
        );
        if (persisted.length > 0) {
          const saved = persistence.saved.get(id);
          assertRule(saved !== undefined, 'The kernel saved no state for the persisted keys.');
          assertRule(
            saved.version === (definition.state.version ?? 1),
            `The saved version is ${saved.version}.`,
          );
        }
      },
    },
    {
      id: 'UNIT-09',
      level: 'must',
      title:
        'A featurized unit can be disabled and enabled, and a centralized unit refuses disable.',
      run: () =>
        boot(async (p) => {
          if (centralized) {
            await expectThrow(() => p.unit(id).disable(), CentralizedDisableError, 'disable');
            return 'centralized';
          }
          await p.unit(id).disable('conformance');
          assertRule(p.status(id) === 'DISABLED', `After disable, the status is ${p.status(id)}.`);
          await p.unit(id).enable();
          await p.settle();
          const status = p.status(id);
          assertRule(
            status === 'READY' || status === 'DEGRADED',
            `After enable, the status is ${status}.`,
          );
          return status;
        }),
    },
    {
      id: 'UNIT-10',
      level: 'should',
      title: 'The persisted keys come back after a restart.',
      async run() {
        const seed = needSeed();
        const keys = readable.filter((key) => persisted.includes(key));
        if (keys.length === 0) throw new RuleSkippedError('No key is both readable and persisted.');
        const persistence = createMemoryPersistence();
        const before = await boot(
          async (p) => {
            await seed(controlOf(p));
            await p.settle();
            return pick(stateView(controlOf(p))!.getSnapshot(), keys);
          },
          { persistence },
        );
        const after = await boot((p) => pick(stateView(controlOf(p))!.getSnapshot(), keys), {
          persistence,
        });
        assertRule(
          sameData(after, before),
          `Before the restart ${JSON.stringify(before)}, after ${JSON.stringify(after)}.`,
        );
      },
    },
    {
      id: 'UNIT-11',
      level: 'must',
      title:
        'On sign-out the unit puts its user data back to the initial values, in its state and in its persisted state.',
      async run() {
        const seed = needUserData();
        const auth = createTestAuth();
        const persistence = createMemoryPersistence();
        await boot(
          async (p) => {
            auth.signIn('conformance-user-1');
            await p.settle();
            await seed(controlOf(p));
            await p.settle();
            const view = stateView(controlOf(p));
            assertRule(view !== undefined, 'The unit has no state view.');
            assertRule(
              !sameData(pick(view.getSnapshot(), userData), pick(initial, userData)),
              'seed did not change the keys of userData.',
            );
            auth.signOut();
            await p.settle();
            const now = pick(view.getSnapshot(), userData);
            assertRule(
              sameData(now, pick(initial, userData)),
              `After the sign-out the user data is ${JSON.stringify(now)}.`,
            );
            const saved = persistence.saved.get(id)?.data as Record<string, unknown> | undefined;
            const kept = userData.filter((key) => persisted.includes(key));
            if (saved && kept.length > 0) {
              assertRule(
                sameData(pick(saved, kept), pick(initial, kept)),
                `The persisted user data is ${JSON.stringify(pick(saved, kept))}.`,
              );
            }
          },
          { persistence, units: hasAuth ? [] : [auth.unit] },
        );
      },
    },
    {
      id: 'UNIT-12',
      level: 'must',
      title:
        'When another user signs in, the unit puts the user data of the first user back to the initial values.',
      async run() {
        const seed = needUserData();
        const auth = createTestAuth();
        await boot(
          async (p) => {
            auth.signIn('conformance-user-1');
            await p.settle();
            await seed(controlOf(p));
            await p.settle();
            auth.signIn('conformance-user-2');
            await p.settle();
            const now = pick(stateView(controlOf(p))!.getSnapshot(), userData);
            assertRule(
              sameData(now, pick(initial, userData)),
              `After the change of user the user data is ${JSON.stringify(now)}.`,
            );
          },
          { units: hasAuth ? [] : [auth.unit] },
        );
      },
    },
  ];
}

/**
 * @summary Runs the rules of any unit (`UNIT`) against one subsystem definition.
 *
 * @description
 * The suite boots the unit with {@linkcode createTestPlatform}, with the subsystems of `options.with`. The
 * rules of the restart and of the sign-out need `options.seed` and `options.userData`, and report `skip`
 * without them. For the sign-out rules the suite adds a test Auth unit ({@linkcode createTestAuth}), so the
 * unit must watch Auth with `watchSignOut` and an optional dependency on `security/auth`. To check a feature,
 * put it in a subsystem of its own.
 *
 * @example
 * Example 1: A unit of an application
 * ```ts
 * const report = await runUnitConformance(counter);
 * console.log(report.passed);
 * ```
 *
 * @example
 * Example 2: A unit that keeps user data
 * ```ts
 * const report = await runUnitConformance(cart, {
 *   seed: (control) => control.commands.add('book'),
 *   userData: ['items'],
 * });
 * ```
 *
 * @param {ISubsystemDefinition} definition The definition to check.
 * @param {IUnitConformanceOptions} [options] The units that it needs, the seed, the keys of the user data, and the run options.
 * @returns {Promise<IConformanceReport>} The report, one result for each rule.
 * @public
 */
export function runUnitConformance(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  definition: ISubsystemDefinition<any, any, any, any>,
  options: IUnitConformanceOptions = {},
): Promise<IConformanceReport> {
  return runConformanceRules(
    `${CONFORMANCE_SUITE.UNIT}:${definition.id}`,
    unitRules(definition as TAnySubsystem, options),
    options,
  );
}
