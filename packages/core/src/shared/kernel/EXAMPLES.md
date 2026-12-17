# Examples: `@webkrnl/core`, the kernel

Defining subsystems, starting a kernel, dependencies between subsystems, and a feature that fails without failing its parent.

## Boot two subsystems that depend on each other

<!-- example id="core/boot-with-a-dependency" runtime="any" -->

A settings subsystem needs storage before it can load the saved theme. The kernel starts `storage` first, then `settings`, and the application changes the theme through a command.

```ts file=main.ts
import { Kernel, defineSubsystem } from '@webkrnl/core';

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
  control: (ctx) => ({
    commands: {
      setTheme(theme: string) {
        ctx.state.update((s) => void (s.theme = theme));
        ctx.dependency<StorageControl>('storage')?.commands.put('theme', theme);
      },
    },
    views: { state: ctx.state.readable },
  }),
});

const kernel = new Kernel([settings, storage]); // the order does not matter
await kernel.start();

const control = kernel.unit<ReturnType<typeof settings.control>>('settings').control!;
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
  requires: [{ target: 'auth', kind: 'optional' }],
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
