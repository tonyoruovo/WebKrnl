/**
 * The gate of M16 (docs/PLAN.md): load, unload, switch off and on, with the
 * dependents in the right order (ARCHITECTURE §24.1, §24.2), the control
 * constructor (§24.4) and extra features (§24.5).
 */
import { describe, expect, it } from 'vitest';

import {
  CentralizedDestroyError,
  CentralizedDisableError,
  createControlInterface,
  createRingBuffer,
  DependencyCycleError,
  defineSubsystem,
  defineUnit,
  DuplicateUnitError,
  FeatureConflictError,
  Kernel,
  KernelStoppedError,
  NO_CONTROL,
  UnitDefinitionError,
  UnknownUnitError,
  ValidationError,
  assertControlInterface,
  isControlInterface,
  withFeatures,
  type IControlInterface,
  type IDependency,
  type ISubsystemDefinition,
  type IUnitDefinition,
} from '../src';

/** A subsystem that records its starts and stops in `log`. */
function unit(
  log: string[],
  id: string,
  overrides: Partial<ISubsystemDefinition> & { requires?: IDependency[] } = {},
): ISubsystemDefinition {
  return {
    id,
    scope: 'tab',
    kind: 'featurized',
    state: { initial: {} },
    init: () => {
      log.push(`start ${id}`);
      return () => void log.push(`stop ${id}`);
    },
    suspend: () => void log.push(`suspend ${id}`),
    resume: () => void log.push(`resume ${id}`),
    control: () => NO_CONTROL,
    ...overrides,
  };
}

function feature(log: string[], id: string, overrides: Partial<IUnitDefinition> = {}) {
  return {
    id,
    state: { initial: {} },
    init: () => {
      log.push(`start ${id}`);
      return () => void log.push(`stop ${id}`);
    },
    control: () => NO_CONTROL,
    ...overrides,
  } satisfies IUnitDefinition;
}

const status = (kernel: Kernel, id: string) => kernel.statuses.getSnapshot()[id]?.status;

describe('M16 gate: load, switch off and on, unload', () => {
  it('keeps the order of the dependents at each step', async () => {
    const log: string[] = [];
    const kernel = new Kernel([unit(log, 'base')], { routes: null });
    await kernel.start();
    expect(log).toEqual(['start base']);

    // Load: a dependent that waits, then the subsystem that it needs.
    const user = await kernel.load(unit(log, 'user', { requires: [{ target: 'cache' }] }));
    expect(user.lifecycle.getSnapshot()).toMatchObject({
      status: 'UNINITIALIZED',
      waitingFor: ['cache'],
    });
    await kernel.load(unit(log, 'cache', { requires: [{ target: 'base' }] }));
    expect(log).toEqual(['start base', 'start cache', 'start user']);
    expect(status(kernel, 'user')).toBe('READY');

    // Off: the required dependent is suspended after the unit stops.
    log.length = 0;
    await kernel.unit('cache').disable('Turned off in the settings.');
    expect(log).toEqual(['stop cache', 'suspend user']);
    expect(kernel.unit('cache').lifecycle.getSnapshot()).toMatchObject({
      status: 'DISABLED',
      reason: 'Turned off in the settings.',
    });
    expect(kernel.unit('user').lifecycle.getSnapshot()).toMatchObject({
      status: 'SUSPENDED',
      reason: 'Waiting for cache.',
    });

    // On: the unit starts, then the dependent resumes.
    log.length = 0;
    await kernel.unit('cache').enable();
    expect(log).toEqual(['start cache', 'resume user']);
    expect(status(kernel, 'user')).toBe('READY');

    // Unload: the unit is gone, and the dependent waits for it again.
    log.length = 0;
    await kernel.unload('cache');
    expect(log).toEqual(['stop cache', 'suspend user']);
    expect(kernel.has('cache')).toBe(false);
    expect(kernel.unitIds).not.toContain('cache');
    expect(kernel.statuses.getSnapshot().cache).toBeUndefined();
    expect(status(kernel, 'user')).toBe('SUSPENDED');

    // The id is free again.
    log.length = 0;
    await kernel.load(unit(log, 'cache'));
    expect(log).toEqual(['start cache', 'resume user']);
    await kernel.stop();
  });

  it('starts a loaded unit with the boot when the kernel has not started', async () => {
    const log: string[] = [];
    const kernel = new Kernel([unit(log, 'a')], { routes: null });
    const handle = await kernel.load(unit(log, 'b', { requires: [{ target: 'a' }] }));
    expect(handle.lifecycle.getSnapshot().status).toBe('UNINITIALIZED');
    expect(log).toEqual([]);
    await kernel.start();
    expect(log).toEqual(['start a', 'start b']);
  });

  it('does not let a loaded unit replace a unit with the same id', async () => {
    const kernel = new Kernel([unit([], 'a')], { routes: null });
    await kernel.start();
    await expect(kernel.load(unit([], 'a'))).rejects.toBeInstanceOf(DuplicateUnitError);
    await expect(kernel.load(unit([], 'a'))).rejects.toBeInstanceOf(UnitDefinitionError);
    await kernel.unit('a').disable();
    await expect(kernel.load(unit([], 'a'))).rejects.toThrow(/unload it first/);
  });

  it('leaves the kernel unchanged when a load closes a cycle', async () => {
    const kernel = new Kernel([unit([], 'a', { requires: [{ target: 'b' }] })], { routes: null });
    await expect(
      kernel.load(unit([], 'b', { requires: [{ target: 'a' }] })),
    ).rejects.toBeInstanceOf(DependencyCycleError);
    expect(kernel.has('b')).toBe(false);
    expect(kernel.unitIds).toEqual(['a']);
  });

  it('refuses a load after stop, and an unload of a feature or a centralized subsystem', async () => {
    const log: string[] = [];
    const kernel = new Kernel(
      [
        unit(log, 'queue', { kind: 'centralized' }),
        unit(log, 'storage', { features: [feature(log, 'idb')] }),
      ],
      { routes: null },
    );
    await kernel.start();
    await expect(kernel.unload('nothing')).rejects.toBeInstanceOf(UnknownUnitError);
    await expect(kernel.unload('storage/idb')).rejects.toBeInstanceOf(UnitDefinitionError);
    await expect(kernel.unload('queue')).rejects.toBeInstanceOf(CentralizedDestroyError);
    await kernel.stop();
    await expect(kernel.load(unit(log, 'late'))).rejects.toBeInstanceOf(KernelStoppedError);
  });
});

describe('Switch a unit off and on (ARCHITECTURE §24.1)', () => {
  it('does not start a unit that the option lists, until it is enabled', async () => {
    const log: string[] = [];
    const kernel = new Kernel(
      [unit(log, 'sync', { features: [feature(log, 'outbox')] }), unit(log, 'analytics')],
      { routes: null, disabled: ['analytics', 'sync/outbox', 'loaded-later'] },
    );
    await kernel.start();
    expect(log).toEqual(['start sync']);
    expect(status(kernel, 'analytics')).toBe('DISABLED');
    expect(status(kernel, 'sync/outbox')).toBe('DISABLED');
    // A disabled feature does not degrade its parent.
    expect(kernel.unit('sync').lifecycle.getSnapshot()).toMatchObject({
      status: 'READY',
      offFeatures: [],
    });
    // An id of the option applies to a unit that loads later.
    await kernel.load(unit(log, 'loaded-later'));
    expect(status(kernel, 'loaded-later')).toBe('DISABLED');

    await kernel.unit('sync/outbox').enable();
    expect(log).toEqual(['start sync', 'start outbox']);
    expect(status(kernel, 'sync')).toBe('READY');
    await kernel.unit('sync/outbox').disable();
    expect(status(kernel, 'sync')).toBe('READY');
  });

  it('keeps a disabled feature off when its parent starts again', async () => {
    const log: string[] = [];
    const kernel = new Kernel([unit(log, 'sync', { features: [feature(log, 'outbox')] })], {
      routes: null,
    });
    await kernel.start();
    await kernel.unit('sync/outbox').disable();
    await kernel.unit('sync').disable();
    log.length = 0;
    await kernel.unit('sync').enable();
    expect(log).toEqual(['start sync']);
    expect(status(kernel, 'sync/outbox')).toBe('DISABLED');
  });

  it('gives undefined to an optional dependent, then the new control', async () => {
    const seen: (IControlInterface | undefined)[] = [];
    const watcher = defineSubsystem({
      id: 'watcher',
      scope: 'tab',
      kind: 'featurized',
      requires: [{ target: 'storage', kind: 'optional' }],
      state: { initial: {} },
      init: (ctx) => void ctx.watch('storage', (control) => seen.push(control)),
      control: () => NO_CONTROL,
    });
    const kernel = new Kernel([unit([], 'storage'), watcher], { routes: null });
    await kernel.start();
    await kernel.unit('storage').disable();
    await kernel.unit('storage').enable();
    expect(seen.map((control) => control !== undefined)).toEqual([true, false, true]);
    expect(status(kernel, 'watcher')).toBe('READY');
  });

  it('saves the persisted state when a unit is switched off', async () => {
    const saved: Record<string, unknown> = {};
    const prefs = defineSubsystem({
      id: 'prefs',
      scope: 'tab',
      kind: 'featurized',
      state: { initial: { theme: 'light' }, policy: { theme: { persisted: true } } },
      control: (ctx) =>
        createControlInterface(ctx, {
          commands: { dark: () => ctx.state.update((s) => void (s.theme = 'dark')) },
        }),
    });
    const kernel = new Kernel([prefs], {
      routes: null,
      persistence: { load: () => undefined, save: (id, state) => void (saved[id] = state) },
    });
    await kernel.start();
    kernel.controls.prefs?.commands.dark();
    await kernel.unit('prefs').disable();
    expect(saved.prefs).toEqual({ version: 1, data: { theme: 'dark' } });
  });

  it('refuses to switch off a centralized subsystem, but not its features', async () => {
    const log: string[] = [];
    const queue = unit(log, 'queue', {
      kind: 'centralized',
      features: [feature(log, 'admission')],
    });
    const kernel = new Kernel([queue], { routes: null });
    await kernel.start();
    await expect(kernel.unit('queue').disable()).rejects.toBeInstanceOf(CentralizedDisableError);
    await kernel.unit('queue/admission').disable();
    expect(status(kernel, 'queue/admission')).toBe('DISABLED');
    expect(() => new Kernel([queue], { disabled: ['queue'] })).toThrow(CentralizedDisableError);
  });

  it('does nothing for enable on a unit that is not disabled, or restart on a disabled one', async () => {
    const log: string[] = [];
    const kernel = new Kernel([unit(log, 'a')], { routes: null, disabled: ['a'] });
    await kernel.start();
    await kernel.unit('a').restart();
    expect(status(kernel, 'a')).toBe('DISABLED');
    await kernel.unit('a').enable();
    await kernel.unit('a').enable();
    expect(log).toEqual(['start a']);
  });
});

describe('Controls of known and loaded units (ARCHITECTURE §24.3)', () => {
  const counter = defineSubsystem({
    id: 'counter',
    scope: 'tab',
    kind: 'featurized',
    state: { initial: { count: 0, secret: 'x' }, policy: { count: { readable: true } } },
    control: (ctx) =>
      createControlInterface(ctx, {
        commands: { increment: () => ctx.state.update((s) => void s.count++) },
      }),
  });

  it('keeps the property of a known unit, and removes the property of a loaded one', async () => {
    const kernel = new Kernel([counter], { routes: null });
    expect('counter' in kernel.controls).toBe(true);
    expect(kernel.controls.counter).toBeUndefined();
    await kernel.start();
    const control = kernel.controls.counter;
    expect(isControlInterface(control)).toBe(true);
    if (isControlInterface(control)) control.commands.increment();
    expect(kernel.controls.counter?.views.state.getSnapshot()).toEqual({ count: 1 });

    await kernel.load(unit([], 'cart'));
    expect('cart' in kernel.controls).toBe(true);
    await kernel.unload('cart');
    expect('cart' in kernel.controls).toBe(false);
    await kernel.unload('counter');
    expect('counter' in kernel.controls).toBe(true);
    expect(kernel.controls.counter).toBeUndefined();
  });
});

describe('createControlInterface (ARCHITECTURE §24.4)', () => {
  async function build<TDefinition extends ISubsystemDefinition>(definition: TDefinition) {
    const kernel = new Kernel([definition], { routes: null });
    await kernel.start();
    return kernel.unit(definition.id).control!;
  }

  it('adds the state view when the policy has a readable key, and the defaults', async () => {
    const control = await build(
      defineSubsystem({
        id: 'a',
        scope: 'tab',
        kind: 'featurized',
        state: { initial: { n: 1, hidden: 2 }, policy: { n: { readable: true } } },
        control: (ctx) => createControlInterface(ctx),
      }),
    );
    expect(control.commands).toEqual({});
    expect(Object.keys(control.views)).toEqual(['state']);
    expect(control.views.state!.getSnapshot()).toEqual({ n: 1 });
  });

  it('keeps a state view that the author gives, and adds nothing without a readable key', async () => {
    const ring = createRingBuffer<number>(2);
    const custom = await build(
      defineSubsystem({
        id: 'b',
        scope: 'tab',
        kind: 'featurized',
        state: { initial: { n: 1 }, policy: { n: { readable: true } } },
        control: (ctx) => createControlInterface(ctx, { views: { state: ring.view } }),
      }),
    );
    expect(custom.views.state).toBe(ring.view);
    const plain = await build(
      defineSubsystem({
        id: 'c',
        scope: 'tab',
        kind: 'featurized',
        state: { initial: { n: 1 }, policy: { n: { persisted: true } } },
        control: (ctx) => createControlInterface(ctx, { views: { history: ring.view } }),
      }),
    );
    expect(Object.keys(plain.views)).toEqual(['history']);
  });

  it('throws ValidationError for a command that is not a function', async () => {
    const kernel = new Kernel(
      [
        defineSubsystem({
          id: 'bad',
          scope: 'tab',
          kind: 'featurized',
          state: { initial: {} },
          // @ts-expect-error A command must be a function.
          control: (ctx) => createControlInterface(ctx, { commands: { run: 1 } }),
        }),
      ],
      { routes: null, onError: () => {} },
    );
    await kernel.start();
    expect(kernel.unit('bad').lifecycle.getSnapshot()).toMatchObject({ status: 'FAILED' });
    expect(kernel.unit('bad').lifecycle.getSnapshot().reason).toMatch(/IControlInterface/);
  });
});

describe('isControlInterface and assertControlInterface', () => {
  it('checks the commands and the views', () => {
    expect(isControlInterface(NO_CONTROL)).toBe(true);
    expect(isControlInterface(undefined)).toBe(false);
    expect(isControlInterface({ commands: { run: 1 }, views: {} })).toBe(false);
    expect(isControlInterface({ commands: {}, views: { state: {} } })).toBe(false);
    expect(isControlInterface({ commands: {}, views: [] })).toBe(false);
    expect(() => assertControlInterface(undefined)).toThrow(ValidationError);
    expect(() => assertControlInterface(undefined)).toThrow(/does not run/);
    expect(() => assertControlInterface({ commands: [] })).toThrow(ValidationError);
    expect(() => assertControlInterface(NO_CONTROL)).not.toThrow();
  });
});

describe('withFeatures (ARCHITECTURE §24.5)', () => {
  const builtIn = defineUnit({ id: 'global', state: { initial: {} }, control: () => NO_CONTROL });
  const base = defineSubsystem({
    id: 'realtime',
    scope: 'tab',
    kind: 'featurized',
    features: [builtIn],
    state: { initial: {} },
    control: () => NO_CONTROL,
  });

  it('adds features without changing the definition', async () => {
    const log: string[] = [];
    const extended = withFeatures(base, [feature(log, 'probe')]);
    expect(extended).not.toBe(base);
    expect(base.features?.map((f) => f.id)).toEqual(['global']);
    expect(extended.features?.map((f) => f.id)).toEqual(['global', 'probe']);
    expect(withFeatures(base)).toBe(base);
    const kernel = new Kernel([extended], { routes: null });
    await kernel.start();
    expect(log).toEqual(['start probe']);
    expect(status(kernel, 'realtime/probe')).toBe('READY');
  });

  it('refuses a feature with the id of a built-in feature or of another added one', () => {
    expect(() => withFeatures(base, [feature([], 'global')])).toThrow(FeatureConflictError);
    expect(() => withFeatures(base, [feature([], 'x'), feature([], 'x')])).toThrow(
      FeatureConflictError,
    );
    expect(() => withFeatures(base, [feature([], 'global')])).toThrow(/disable "realtime\/global"/);
  });

  it('lets a feature reach its parent through an optional dependency', async () => {
    const parent = defineSubsystem({
      id: 'global-state',
      scope: 'tab',
      kind: 'featurized',
      state: { initial: { online: true }, policy: { online: { readable: true } } },
      control: (ctx) =>
        createControlInterface(ctx, {
          commands: {
            setOnline: (online: boolean) => ctx.state.update((s) => void (s.online = online)),
          },
        }),
    });
    type TParent = ReturnType<typeof parent.control>;
    const probe = defineUnit({
      id: 'probe',
      requires: [{ target: 'global-state', kind: 'optional' }],
      state: { initial: {} },
      init: (ctx) =>
        void ctx.watch<TParent>('global-state', (control) => control?.commands.setOnline(false)),
      control: () => NO_CONTROL,
    });
    const kernel = new Kernel([withFeatures(parent, [probe])], { routes: null });
    await kernel.start();
    await kernel.settled();
    expect(kernel.controls['global-state']?.views.state.getSnapshot()).toEqual({ online: false });
  });
});
