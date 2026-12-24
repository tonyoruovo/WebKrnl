# Examples: `@webkrnl/transport`

The Transport group: the Queue, the Notification Center, the hub, Realtime and Network as members of one unit. The examples of each member are in its folder: [`queue/`](queue/EXAMPLES.md), [`notification/`](notification/EXAMPLES.md), [`hub/`](hub/EXAMPLES.md), [`realtime/`](realtime/EXAMPLES.md) and [`network/`](network/EXAMPLES.md).

## Boot the Transport group, and route a request through the Queue

<!-- example id="transport/group" runtime="any" -->

An app boots the Transport group and gives its router to the kernel, so the Queue routes every packet. A billing subsystem answers a request, and Network sends a request to a fake server. The Queue is centralized, so the group cannot be disabled.

```ts file=main.ts
import {
  CentralizedDisableError,
  Kernel,
  NO_CONTROL,
  defineSubsystem,
  type IPacketPort,
} from '@webkrnl/core';
import { createTransport } from '@webkrnl/transport';

let port: IPacketPort | undefined;
const app = defineSubsystem({
  id: 'app',
  scope: 'tab',
  kind: 'featurized',
  state: { initial: {} },
  init: (ctx) => void (port = ctx.port),
  control: () => NO_CONTROL,
});
const billing = defineSubsystem({
  id: 'billing',
  scope: 'tab',
  kind: 'featurized',
  state: { initial: {} },
  receive: () => 'charged',
  control: () => NO_CONTROL,
});

const transport = createTransport({
  network: { baseUrl: 'https://api.example/', fetch: async () => Response.json({ ok: true }) },
});
const kernel = new Kernel([transport.subsystem, app, billing], {
  router: transport.router,
  routes: null,
});
await kernel.start();

const reply = await port!.request<string>({ eventId: 'charge', payload: 30, target: 'billing' });
console.log('reply:', reply);
console.log(
  'routed by the Queue:',
  kernel.controls['transport/queue']?.views.state.getSnapshot().depth === 0,
);
const response = await kernel.controls['transport/network']?.commands.get('/status');
console.log('network:', JSON.stringify(response?.data));

try {
  await kernel.unit('transport').disable();
} catch (error) {
  console.log('disable the group:', error instanceof CentralizedDisableError);
}
await kernel.stop();
```

```text output
reply: charged
routed by the Queue: true
network: {"ok":true}
disable the group: true
```
