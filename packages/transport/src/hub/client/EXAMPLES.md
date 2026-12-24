# Examples: the Window client of `@webkrnl/transport`

Each tab runs one Window client. It connects to the hub page, or to the other tabs directly, and carries the broadcasts of the Window scope.

## Connect the tabs of several subdomains

<!-- example id="transport/hub-subdomains" runtime="none" -->

On `shop.example.com` and `blog.example.com`, the transport frames the hub page from the apex. It reports whether the browser shares the hub. Safari and iOS partition it, so the app gives a relay (the Global transport, from M8) to reach every subdomain there. This example needs several origins, so the doc page does not run it.

```ts file=main.ts
import { Kernel } from '@webkrnl/core';
import {
  WINDOW_TRANSPORT_ID,
  createWindowTransport,
  type IWindowRelay,
  type IWindowTransportControl,
} from '@webkrnl/transport';
import { createNotificationCenter } from '@webkrnl/transport';
import { createQueue } from '@webkrnl/transport';

declare const globalRelay: IWindowRelay | undefined; // from the Global transport, when configured

const notification = createNotificationCenter();
const queue = createQueue({ fanOut: notification.fanOut });
const kernel = new Kernel(
  [
    queue.subsystem,
    notification.subsystem,
    createWindowTransport({
      hubUrl: 'https://example.com/__platform/hub.html',
      relay: globalRelay,
    }),
  ],
  { router: queue.router },
);
await kernel.start();

const { views } = kernel.unit<IWindowTransportControl>(WINDOW_TRANSPORT_ID).control!;
views.state.subscribe(() => {
  const { connection, hub, reach } = views.state.getSnapshot();
  console.log(`hub ${connection}, partition ${hub}, Window broadcasts reach: ${reach}`);
  if (reach === 'origin')
    console.warn('This browser partitions the hub: other subdomains are not reached.');
});
```
