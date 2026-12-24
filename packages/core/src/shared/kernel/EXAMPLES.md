# Examples: `@webkrnl/core`, the kernel

Defining subsystems, starting a kernel, dependencies between subsystems, and a feature that fails without failing its parent. Then the capabilities of M16 (ARCHITECTURE §24): the control constructor, typed controls, loading and unloading, switching a unit off and on, and extra features.

## Boot two subsystems that depend on each other

<!-- example id="core/boot-with-a-dependency" runtime="any" -->

A settings subsystem needs storage before it can load the saved theme. The kernel starts `storage` first, then `settings`, and the application changes the theme through a command.

```ts file=main.ts
import { Kernel, createControlInterface, defineSubsystem, isControlInterface } from '@webkrnl/core';

const storage = defineSubsystem({
  id: 'storage',
  scope: 'tab',
  kind: 'featurized',
  state: { initial: { items: { theme: 'dark' } as Record<string, string> } },
  control: (ctx) => ({
    commands: {
      get: (key: string) => ctx.state.get().items[key],
      put: (key: string, value: string) => ctx.state.update((s) => void (s.items[key] = value)),
    },
    views: {},
  }),
});
type StorageControl = ReturnType<typeof storage.control>;

const settings = defineSubsystem({
  id: 'settings',
  scope: 'tab',
  kind: 'featurized',
  requires: [{ target: 'storage' }],
  state: { initial: { theme: 'light' }, policy: { theme: { readable: true } } },
  init: (ctx) => {
    const saved = ctx.dependency<StorageControl>('storage')?.commands.get('theme');
    if (saved) ctx.state.update((s) => void (s.theme = saved));
  },
  // The constructor adds views.state, because the policy has a readable key.
  control: (ctx) =>
    createControlInterface(ctx, {
      commands: {
        setTheme(theme: string) {
          ctx.state.update((s) => void (s.theme = theme));
          ctx.dependency<StorageControl>('storage')?.commands.put('theme', theme);
        },
      },
    }),
});

const kernel = new Kernel([settings, storage]); // the order does not matter
await kernel.start();

const control = kernel.controls.settings; // typed: the kernel knows the unit
if (!isControlInterface(control)) throw new Error('settings does not run');
console.log('loaded theme:', control.views.state.getSnapshot().theme);
control.commands.setTheme('light');
console.log('new theme:', control.views.state.getSnapshot().theme);
console.log('storage status:', kernel.unit('storage').lifecycle.getSnapshot().status);
await kernel.stop();
```

```text output
loaded theme: dark
new theme: light
storage status: READY
```

## Keep a subsystem running when one feature fails

<!-- example id="core/degraded-feature" runtime="any" -->

Storage has two backends as features. When IndexedDB is blocked, only that feature fails: the subsystem is `DEGRADED` and still works. A restart brings the feature back.

```ts file=main.ts
import { Kernel, NO_CONTROL, defineSubsystem, defineUnit } from '@webkrnl/core';

let indexedDbBlocked = true;

const memory = defineUnit({ id: 'memory', state: { initial: {} }, control: () => NO_CONTROL });
const idb = defineUnit({
  id: 'idb',
  state: { initial: {} },
  init: () => {
    if (indexedDbBlocked) throw new Error('IndexedDB is blocked in private mode.');
  },
  control: () => NO_CONTROL,
});

const storage = defineSubsystem({
  id: 'storage',
  scope: 'tab',
  kind: 'featurized',
  state: { initial: {} },
  features: [memory, idb],
  control: () => NO_CONTROL,
});

const kernel = new Kernel([storage], { onError: () => {} });
await kernel.start();

const show = () => {
  const { status, offFeatures } = kernel.unit('storage').lifecycle.getSnapshot();
  console.log(`storage: ${status}, off: [${offFeatures.join(', ')}]`);
};
show();
console.log('idb reason:', kernel.unit('storage/idb').lifecycle.getSnapshot().reason);

indexedDbBlocked = false;
await kernel.unit('storage/idb').restart();
show();
await kernel.stop();
```

```text output
storage: DEGRADED, off: [idb]
idb reason: IndexedDB is blocked in private mode.
storage: READY, off: []
```

## Wipe the data of the user at sign-out

<!-- example id="core/watch-sign-out" runtime="any" -->

A notes subsystem keeps the notes of the user who is signed in. `watchSignOut` calls its listener when the user signs out, or when another user signs in. A refresh of the same user does not call it.

```ts file=main.ts
import { defineSubsystem, watchSignOut } from '@webkrnl/core';
import { createTestAuth, createTestPlatform } from '@webkrnl/core/testing';

const notes = defineSubsystem({
  id: 'notes',
  scope: 'tab',
  kind: 'featurized',
  requires: [{ target: 'security/auth', kind: 'optional' }], // Auth, in the Security group
  state: { initial: { items: [] as string[] } },
  init: (ctx) =>
    watchSignOut(ctx, (reason) => {
      ctx.state.update((s) => void (s.items = []));
      console.log('wiped:', reason);
    }),
  control: (ctx) => ({
    commands: {
      add: (note: string) => ctx.state.update((s) => void s.items.push(note)),
      count: () => ctx.state.get().items.length,
    },
    views: {},
  }),
});

const auth = createTestAuth();
const platform = createTestPlatform([auth.unit, notes]);
await platform.start();
const { commands } = platform.unit<ReturnType<typeof notes.control>>('notes').control!;

auth.signIn('ada');
await platform.settle();
commands.add('Shopping list');
console.log('notes of ada:', commands.count());

auth.signIn('grace');
await platform.settle();
console.log('notes of grace:', commands.count());

auth.signOut();
await platform.settle();
await platform.stop();
```

```text output
notes of ada: 1
wiped: user-changed
notes of grace: 0
wiped: sign-out
```

## Build a control interface with the defaults

<!-- example id="core/control-constructor" runtime="any" -->

`createControlInterface` adds `views.state` when the policy has a readable key, keeps the views that the author gives, and fills `commands` and `views` with `{}`. The readable view has exactly the readable keys, and none of them is optional.

```ts file=main.ts
import {
  Kernel,
  createControlInterface,
  createRingBuffer,
  defineSubsystem,
  isControlInterface,
} from '@webkrnl/core';

const history = createRingBuffer<number>(3, (flush) => flush());

const counter = defineSubsystem({
  id: 'counter',
  scope: 'tab',
  kind: 'featurized',
  state: { initial: { count: 0, step: 1 }, policy: { count: { readable: true } } },
  control: (ctx) =>
    createControlInterface(ctx, {
      commands: {
        increment() {
          ctx.state.update((s) => void (s.count += s.step));
          history.push(ctx.state.get().count);
        },
      },
      views: { history: history.view },
    }),
});

const silent = defineSubsystem({
  id: 'silent',
  scope: 'tab',
  kind: 'featurized',
  state: { initial: { secret: 'x' } },
  control: (ctx) => createControlInterface(ctx),
});

const kernel = new Kernel([counter, silent]);
await kernel.start();
const control = kernel.controls.counter;
if (isControlInterface(control)) {
  control.commands.increment();
  control.commands.increment();
  console.log('state:', JSON.stringify(control.views.state.getSnapshot())); // { count: number }
  console.log('history:', JSON.stringify(control.views.history.getSnapshot()));
  console.log('views:', Object.keys(control.views).join(', '));
}
console.log('silent:', JSON.stringify(kernel.controls.silent));
await kernel.stop();
```

```text output
state: {"count":2}
history: [1,2]
views: state, history
silent: {"commands":{},"views":{}}
```

## Read the controls of known and loaded units

<!-- example id="core/typed-controls" runtime="any" -->

The kernel knows the units of its constructor, so their properties always exist in `kernel.controls`, with the value `undefined` while they do not run. A unit that the application loads later has its property only while it is loaded. `isControlInterface` removes `undefined`, and `assertControlInterface` throws `ValidationError`.

```ts file=main.ts
import {
  Kernel,
  NO_CONTROL,
  ValidationError,
  assertControlInterface,
  defineSubsystem,
  isControlInterface,
} from '@webkrnl/core';

const ping = defineSubsystem({
  id: 'ping',
  scope: 'tab',
  kind: 'featurized',
  state: { initial: {} },
  control: () => ({ commands: { ping: () => 'pong' }, views: {} }),
});
const cart = defineSubsystem({
  id: 'cart',
  scope: 'tab',
  kind: 'featurized',
  state: { initial: {} },
  control: () => NO_CONTROL,
});

// The second type parameter declares the units that can load later.
const kernel = new Kernel<readonly [typeof ping], { cart: typeof NO_CONTROL }>([ping]);
console.log('before start:', 'ping' in kernel.controls, kernel.controls.ping);
try {
  assertControlInterface(kernel.controls.ping);
} catch (error) {
  console.log('assert:', error instanceof ValidationError);
}

await kernel.start();
const control = kernel.controls.ping; // { commands: { ping(): string } } | undefined
if (isControlInterface(control)) console.log('ping:', control.commands.ping());

console.log('cart before load:', 'cart' in kernel.controls);
await kernel.load(cart);
console.log('cart after load:', 'cart' in kernel.controls, kernel.controls.cart === NO_CONTROL);
await kernel.stop();
```

```text output
before start: true undefined
assert: true
ping: pong
cart before load: false
cart after load: true true
```

## Load and unload a subsystem after the start

<!-- example id="core/load-and-unload" runtime="any" -->

A report waits for an export subsystem that the application loads on demand. The kernel starts the export, then the report. After the unload, the report waits again. A loaded unit cannot replace a unit with the same id.

```ts file=main.ts
import { DuplicateUnitError, Kernel, NO_CONTROL, defineSubsystem } from '@webkrnl/core';

const unit = (id: string, requires: string[] = []) =>
  defineSubsystem({
    id,
    scope: 'tab',
    kind: 'featurized',
    requires: requires.map((target) => ({ target })),
    state: { initial: {} },
    init: () => {
      console.log('start', id);
      return () => console.log('stop', id);
    },
    control: () => NO_CONTROL,
  });

const kernel = new Kernel([unit('report', ['export'])]);
await kernel.start();
console.log('report waits for:', kernel.unit('report').lifecycle.getSnapshot().waitingFor.join());

await kernel.load(unit('export'));
console.log('report:', kernel.unit('report').lifecycle.getSnapshot().status);

try {
  await kernel.load(unit('export'));
} catch (error) {
  console.log('second load:', error instanceof DuplicateUnitError);
}

await kernel.unload('export');
console.log('report:', kernel.unit('report').lifecycle.getSnapshot().status);
console.log('has export:', kernel.has('export'));
await kernel.stop();
```

```text output
report waits for: export
start export
start report
report: READY
second load: true
stop export
report: SUSPENDED
has export: false
stop report
```

## Switch a unit off and on

<!-- example id="core/switch-off" runtime="any" -->

The kernel option `disabled` keeps a unit off from the start. `disable` and `enable` switch a unit at run time. A unit that requires it is suspended, and resumes when it runs again. The kernel does not remember the switch: the application keeps its own record and gives it again at the next start.

```ts file=main.ts
import { CentralizedDisableError, Kernel, NO_CONTROL, defineSubsystem } from '@webkrnl/core';

const unit = (id: string, extra: { requires?: string[]; kind?: 'centralized' } = {}) =>
  defineSubsystem({
    id,
    scope: 'tab',
    kind: extra.kind ?? 'featurized',
    requires: (extra.requires ?? []).map((target) => ({ target })),
    state: { initial: {} },
    init: () => {
      console.log('start', id);
      return () => console.log('stop', id);
    },
    suspend: () => console.log('suspend', id),
    resume: () => console.log('resume', id),
    control: () => NO_CONTROL,
  });

const saved = { off: ['analytics'] }; // the record of the application
const kernel = new Kernel(
  [
    unit('queue', { kind: 'centralized' }),
    unit('sync'),
    unit('ui', { requires: ['sync'] }),
    unit('analytics'),
  ],
  { disabled: saved.off },
);
await kernel.start();
console.log('analytics:', kernel.unit('analytics').lifecycle.getSnapshot().status);

await kernel.unit('sync').disable('The user works offline.');
console.log('ui:', kernel.unit('ui').lifecycle.getSnapshot().reason);
await kernel.unit('sync').enable();

try {
  await kernel.unit('queue').disable();
} catch (error) {
  console.log('queue:', error instanceof CentralizedDisableError);
}
await kernel.stop();
```

```text output
start queue
start sync
start ui
analytics: DISABLED
stop sync
suspend ui
ui: Waiting for sync.
start sync
resume ui
queue: true
stop ui
stop sync
stop queue
```

## Add a feature to a subsystem

<!-- example id="core/extra-feature" runtime="any" -->

`withFeatures` adds features to a subsystem without changing its definition. The feature reaches its parent through an optional dependency and `ctx.watch`, and it changes the state of the parent only through a command. A feature with the id of a built-in feature throws `FeatureConflictError`: disable the built-in feature instead.

```ts file=main.ts
import {
  FeatureConflictError,
  Kernel,
  NO_CONTROL,
  createControlInterface,
  defineSubsystem,
  defineUnit,
  withFeatures,
} from '@webkrnl/core';

const tabCount = defineUnit({ id: 'tab-count', state: { initial: {} }, control: () => NO_CONTROL });
const globalState = defineSubsystem({
  id: 'global-state',
  scope: 'tab',
  kind: 'featurized',
  features: [tabCount],
  state: { initial: { online: true }, policy: { online: { readable: true } } },
  control: (ctx) =>
    createControlInterface(ctx, {
      commands: {
        setOnline: (online: boolean) => ctx.state.update((s) => void (s.online = online)),
      },
    }),
});
type TGlobalState = ReturnType<typeof globalState.control>;

const probe = defineUnit({
  id: 'probe',
  requires: [{ target: 'global-state', kind: 'optional' }],
  state: { initial: {} },
  init: (ctx) =>
    void ctx.watch<TGlobalState>('global-state', (parent) => parent?.commands.setOnline(false)),
  control: () => NO_CONTROL,
});

try {
  withFeatures(globalState, [
    defineUnit({ id: 'tab-count', state: { initial: {} }, control: () => NO_CONTROL }),
  ]);
} catch (error) {
  console.log('replace:', error instanceof FeatureConflictError);
}

const kernel = new Kernel([withFeatures(globalState, [probe])]);
await kernel.start();
await kernel.settled();
console.log('features:', kernel.unitIds.join(', '));
console.log('online:', kernel.controls['global-state']?.views.state.getSnapshot().online);
await kernel.stop();
```

```text output
replace: true
features: global-state, global-state/tab-count, global-state/probe
online: false
```

## Put subsystems together in a group

<!-- example id="core/group" runtime="any" -->

A group is a subsystem whose features are subsystems, its members. Each member keeps its own scope and `receive`, and the kernel addresses it by its full id, so another subsystem asks `state/settings` directly. The group is centralized when one member is, so it cannot be unloaded, and that member cannot be disabled. A featurized member can.

```ts file=main.ts
import {
  CentralizedDisableError,
  Kernel,
  NO_CONTROL,
  defineGroup,
  defineSubsystem,
  isControlInterface,
} from '@webkrnl/core';

const device = defineSubsystem({
  id: 'device',
  scope: 'tab',
  kind: 'centralized',
  state: { initial: {} },
  control: () => NO_CONTROL,
});
const settings = defineSubsystem({
  id: 'settings',
  scope: 'window',
  kind: 'featurized',
  state: { initial: {} },
  receive: (packet) => (packet.take() === 'locale' ? 'fr' : null),
  control: () => NO_CONTROL,
});
const page = defineSubsystem({
  id: 'page',
  scope: 'tab',
  kind: 'featurized',
  state: { initial: {} },
  control: (ctx) => ({
    commands: {
      locale: () =>
        ctx.port.request<string>({ eventId: 'get', payload: 'locale', target: 'state/settings' }),
    },
    views: {},
  }),
});

const state = defineGroup({ id: 'state', members: [device, settings] });
const kernel = new Kernel([state, page], { routes: null });
await kernel.start();
console.log('group:', state.kind, kernel.statuses.getSnapshot().state?.status);
console.log('scope of state/settings:', kernel.scopeOf('state/settings'));

const control = kernel.controls.page;
if (isControlInterface(control)) console.log('locale:', await control.commands.locale());

try {
  await kernel.unit('state/device').disable();
} catch (error) {
  console.log('disable device:', error instanceof CentralizedDisableError);
}
await kernel.unit('state/settings').disable();
console.log('settings:', kernel.statuses.getSnapshot()['state/settings']?.status);
await kernel.stop();
```

```text output
group: centralized READY
scope of state/settings: window
locale: fr
disable device: true
settings: DISABLED
```
