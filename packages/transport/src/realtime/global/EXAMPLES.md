# Examples: the Global feature of `@webkrnl/transport`

The Global feature carries the broadcasts of the Global scope to the other devices of a user, through the socket or through HTTP. It keeps an outbox until the server acknowledges each envelope.

## Send a Global broadcast to another device

<!-- example id="transport/realtime-global" runtime="any" -->

The user changes a setting on the laptop. The phone gets the change. Each device runs Realtime with the option `global`; the fake server forwards `platform:global` to the other sockets and acknowledges each envelope, as [the wire protocol](../../../../../docs/WIRE-PROTOCOL.md) says.

```ts file=main.ts
import { Kernel, NO_CONTROL, type IPacketPort, type ISubsystemDefinition } from '@webkrnl/core';
import { createNotificationCenter } from '@webkrnl/transport';
import { createQueue } from '@webkrnl/transport';
import {
  REALTIME_ID,
  createRealtime,
  type IGlobalControl,
  type ISocketLike,
} from '@webkrnl/transport';

// A fake server: it forwards a reserved topic to the other subscribers, then sends an ack.
const subscribers = new Map<ISocketLike, Set<string>>();
function connect(): ISocketLike {
  const deliver = (to: ISocketLike, frame: unknown) =>
    setTimeout(() => to.onmessage?.({ data: JSON.stringify(frame) }), 1);
  const socket: ISocketLike = {
    readyState: 0,
    onopen: null,
    onmessage: null,
    onclose: null,
    onerror: null,
    send(data) {
      const frame = JSON.parse(String(data)) as {
        type: string;
        topic?: string;
        data?: { metadata: { messageId: string } };
      };
      if (frame.type === 'subscribe') subscribers.get(socket)!.add(frame.topic!);
      if (frame.type !== 'publish') return;
      for (const [other, topics] of subscribers) {
        if (other !== socket && topics.has(frame.topic!))
          deliver(other, { type: 'message', topic: frame.topic, data: frame.data });
      }
      deliver(socket, { type: 'ack', data: frame.data!.metadata.messageId });
    },
    close() {},
  };
  subscribers.set(socket, new Set());
  setTimeout(() => {
    (socket as { readyState: number }).readyState = 1;
    socket.onopen?.({});
  }, 1);
  return socket;
}

async function device(name: string) {
  let port: IPacketPort | undefined;
  const settings: ISubsystemDefinition = {
    id: 'settings',
    scope: 'global',
    kind: 'featurized',
    state: { initial: {} },
    subscribes: ['settings:changed'],
    init: (ctx) => void (port = ctx.port),
    receive: (packet) => console.log(`${name} got:`, JSON.stringify(packet.take())),
    control: () => NO_CONTROL,
  };
  const notification = createNotificationCenter();
  const queue = createQueue({ fanOut: notification.fanOut });
  const kernel = new Kernel(
    [
      queue.subsystem,
      notification.subsystem,
      createRealtime({
        url: 'wss://rt.example/socket',
        hosts: ['virtual'],
        socket: connect,
        global: {},
      }),
      settings,
    ] as ISubsystemDefinition[],
    { router: queue.router },
  );
  await kernel.start();
  const global = kernel.unit<IGlobalControl>(`${REALTIME_ID}/global`).control!;
  return { kernel, port: () => port!, global };
}
const wait = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

const laptop = await device('laptop');
const phone = await device('phone');
while (laptop.global.views.state.getSnapshot().transport !== 'socket') await wait(5);
await wait(20); // the subscriptions reach the server

await laptop.port().send({ eventId: 'settings:changed', payload: { theme: 'dark' } });
while (laptop.global.views.state.getSnapshot().outbox !== 0) await wait(5);
await wait(20);
console.log('laptop outbox:', laptop.global.views.state.getSnapshot().outbox);
await laptop.kernel.stop();
await phone.kernel.stop();
```

```text output
phone got: {"theme":"dark"}
laptop outbox: 0
```
