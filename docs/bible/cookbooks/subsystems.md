# Cookbook: subsystems

Tasks about the units of an application. The kernel examples of `@webkrnl/core` show each capability alone. This page shows them inside the platform.

## Add a subsystem of your app to the platform

<!-- example id="bible/app-subsystem" runtime="any" -->

A shop keeps its cart in a subsystem of its own. The platform boots it with the pre-made subsystems, and the cart waits for Settings, a member of the State group (`state/settings`). Its items are readable and persisted, and its draft stays private.

```ts file=main.ts
import { assertControlInterface, createControlInterface, defineSubsystem } from '@webkrnl/core';
import { createPlatform } from '@webkrnl/platform';

const cart = defineSubsystem({
  id: 'cart',
  scope: 'tab',
  kind: 'featurized',
  requires: [{ target: 'state/settings' }], // a member of the State group, by its full id
  state: {
    initial: { items: [] as string[], draft: '' },
    policy: { items: { readable: true, persisted: true } },
  },
  control: (ctx) =>
    createControlInterface(ctx, {
      commands: {
        add(item: string) {
          ctx.state.update((s) => void s.items.push(item));
        },
      },
    }),
});

const platform = createPlatform({
  appName: 'shop',
  routes: null,
  persistence: false,
  branding: { translation: false },
  units: [cart],
});
await platform.start();

const control = platform.controls.cart; // typed from the definition
assertControlInterface(control);
control.commands.add('tea');
control.commands.add('cups');
console.log('items:', JSON.stringify(control.views.state.getSnapshot()));
console.log('status:', platform.kernel.statuses.getSnapshot().cart?.status);
await platform.stop();
```

```text output
items: {"items":["tea","cups"]}
status: READY
```
