# Examples: the environment of `@webkrnl/state`

An environment tells Global State if the device is online and if the page is visible. `createStaticEnvironment` gives fixed values that a test or a server can change.

## Show an offline banner

<!-- example id="state/device-offline-banner" runtime="any" -->

The `online` and `visible` states are part of the state view. This example uses a static environment, so it can go offline on demand. In an app, `createBrowserEnvironment` follows the real browser events.

```ts file=main.ts
import { Kernel } from '@webkrnl/core';
import {
  DEVICE_ID,
  createDevice,
  createStaticEnvironment,
  type IDeviceControl,
} from '@webkrnl/state';

const environment = createStaticEnvironment({ online: true });
const kernel = new Kernel([createDevice({ environment, tabIdentity: false })]);
await kernel.start();

const { views } = kernel.unit<IDeviceControl>(DEVICE_ID).control!;
let bannerShown = false;
views.state.subscribe(() => {
  const offline = views.state.getSnapshot().online === false;
  if (offline !== bannerShown)
    console.log(offline ? 'show banner: You are offline' : 'hide banner');
  bannerShown = offline;
});

environment.set({ online: false }); // the network drops
await new Promise((resolve) => setTimeout(resolve, 0));
environment.set({ online: true }); // the network is back
await new Promise((resolve) => setTimeout(resolve, 0));
await kernel.stop();
```

```text output
show banner: You are offline
hide banner
```
