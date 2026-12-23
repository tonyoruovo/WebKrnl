# Examples: `@webkrnl/global-state`

Global State finds the status of the platform from the lifecycle of each unit and from the work in progress. It answers admission questions, follows the online and visible states, and gives each tab an id.

## Show a busy indicator and hold optional work

<!-- example id="global-state/busy-and-admission" runtime="any" -->

An app shows a spinner while the platform is `BUSY`, and holds `LOW` work, such as analytics, until the platform is `IDLE` again.

```ts file=main.ts
import { Kernel } from '@webkrnl/core';
import {
  GLOBAL_STATE_ID,
  createGlobalState,
  createStaticEnvironment,
  type IGlobalStateControl,
} from '@webkrnl/global-state';

const kernel = new Kernel([
  createGlobalState({
    busyThreshold: 2, // more than 2 pending works makes the platform BUSY
    environment: createStaticEnvironment(),
    tabIdentity: false,
  }),
]);
await kernel.start();
const { commands, views } = kernel.unit<IGlobalStateControl>(GLOBAL_STATE_ID).control!;
const show = (label: string) => console.log(label, views.state.getSnapshot().status);

show('after boot:');
for (const id of ['upload-1', 'upload-2', 'upload-3']) {
  commands.beginWork({ id, subsystemId: 'files', importance: 'MEDIUM', label: 'Upload' });
}
show('three uploads:');
console.log('accept analytics now?', commands.canAccept('LOW'));
console.log('accept a payment now?', commands.canAccept('CRITICAL'));

for (const id of ['upload-1', 'upload-2', 'upload-3']) commands.endWork(id);
show('uploads done:');
await kernel.stop();
```

```text output
after boot: IDLE
three uploads: BUSY
accept analytics now? false
accept a payment now? true
uploads done: IDLE
```
