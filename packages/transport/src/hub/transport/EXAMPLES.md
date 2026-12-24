# Examples: the Window transport of `@webkrnl/transport`

`createWindowTransport` is the subsystem that gives the kernel the Window scope. It runs the Window client of the tab.

## Sync a setting across the tabs of one origin

<!-- example id="transport/hub-single-origin-tabs" runtime="any" -->

A single-origin app needs no hub page. Without `hubUrl`, the Window transport uses a `BroadcastChannel` on the origin of the app. A theme change in one tab reaches the other tab. This example runs two kernels in one page as two tabs.

```ts file=main.ts
import { Kernel, defineSubsystem, type IPacketPort } from '@webkrnl/core';
import {
  WINDOW_TRANSPORT_ID,
  createWindowTransport,
  type IWindowTransportControl,
} from '@webkrnl/transport';
import { createNotificationCenter } from '@webkrnl/transport';
import { createQueue } from '@webkrnl/transport';

async function openTab(name: string) {
  let port: IPacketPort | undefined;
  const theme = defineSubsystem({
    id: 'theme',
    scope: 'window', // its broadcasts reach every tab
    kind: 'featurized',
    subscribes: ['theme:changed'],
    state: { initial: {} },
    init: (ctx) => void (port = ctx.port),
    receive: (packet) => console.log(`${name} applies theme ${String(packet.take())}`),
    control: () => ({ commands: {}, views: {} }),
  });
  const notification = createNotificationCenter();
  const queue = createQueue({ fanOut: notification.fanOut });
  const kernel = new Kernel(
    [
      queue.subsystem,
      notification.subsystem,
      createWindowTransport({ origin: 'https://app.example', channel: 'hub-demo' }),
      theme,
    ],
    { router: queue.router },
  );
  await kernel.start();
  const transport = kernel.unit<IWindowTransportControl>(WINDOW_TRANSPORT_ID).control!;
  while (transport.views.state.getSnapshot().connection !== 'connected') {
    await new Promise((resolve) => setTimeout(resolve, 5));
  }
  return {
    kernel,
    transport,
    setTheme: (value: string) => port!.send({ eventId: 'theme:changed', payload: value }),
  };
}

const a = await openTab('tab A');
const b = await openTab('tab B');
const { mode, reach } = a.transport.views.state.getSnapshot();
console.log(`mode: ${mode}, reach: ${reach}`);

await a.setTheme('dark');
await new Promise((resolve) => setTimeout(resolve, 50));
await a.kernel.stop();
await b.kernel.stop();
```

```text output
mode: single-origin, reach: site
tab B applies theme dark
```
