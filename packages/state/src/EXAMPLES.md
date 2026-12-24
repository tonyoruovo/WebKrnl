# Examples: `@webkrnl/state`

The State group: Device, Settings, Storage and Sync as members of one unit. The examples of each member are in its folder: [`device/`](device/EXAMPLES.md), [`settings/`](settings/EXAMPLES.md), [`storage/`](storage/EXAMPLES.md) and [`sync/`](sync/EXAMPLES.md).

## Boot the State group, and switch a member off

<!-- example id="state/group" runtime="any" -->

An app boots the State group without Sync. Each member has its full id, and another subsystem reads Device by that id. Device is centralized, so it cannot be disabled, while Settings can.

```ts file=main.ts
import { CentralizedDisableError, Kernel } from '@webkrnl/core';
import { createState, createStaticEnvironment } from '@webkrnl/state';

const environment = createStaticEnvironment({ online: false });
const kernel = new Kernel(
  [
    createState({
      device: { environment, tabIdentity: false, tabCount: false },
      storage: { hosts: ['virtual'], keys: null, quota: false },
      sync: false,
    }),
  ],
  { routes: null },
);
await kernel.start();

const members = kernel.unitIds.filter((id) => /^state\/[a-z-]+$/.test(id));
console.log('members:', members.join(', '));
const device = kernel.controls['state/device'];
console.log('online:', device?.views.state.getSnapshot().online);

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
members: state/device, state/settings, state/storage
online: false
disable device: true
settings: DISABLED
```
