# Examples: the bus of `@webkrnl/server-core`

`createMemoryBus` carries accepted messages between the cores of one process. An adapter for Redis, NATS or Durable Objects implements the same two methods for many processes.

## Two cores share one bus

<!-- example id="server-core/memory-bus" runtime="any" -->

A server listens on two ports, with one core for each port. A Global broadcast that a device sends to the first core reaches the other device of the same user on the second core.

```ts file=main.ts
import { createMemoryBus, createServerCore } from '@webkrnl/server-core';

const bus = createMemoryBus();
const authenticate = ({ token }: { token: string | null }) => (token ? { userId: token } : null);
const first = createServerCore({ authenticate, bus });
const second = createServerCore({ authenticate, bus });

const got: string[] = [];
const laptop = first.connect(
  { send: () => {}, close: () => {} },
  new Request('http://x/socket?access_token=alice'),
);
const phone = second.connect(
  { send: (text) => got.push(JSON.parse(text).type), close: () => {} },
  new Request('http://x/socket?access_token=alice'),
);
phone.receive(JSON.stringify({ type: 'subscribe', topic: 'platform:global' }));
await new Promise((resolve) => setTimeout(resolve, 10)); // the subscription arrives first

const id = crypto.randomUUID();
const envelope = {
  v: 1,
  eventId: 'note:saved',
  actionName: 'note:saved',
  importance: 'MEDIUM',
  payload: { id: 'n1' },
  metadata: {
    messageId: id,
    source: 'notes',
    target: null,
    scope: 'global',
    timestamp: Date.now(),
    traceId: id,
    spanId: id,
  },
  fingerprints: { entries: [], dropped: 0 },
};
laptop.receive(JSON.stringify({ type: 'publish', topic: 'platform:global', data: envelope }));
await new Promise((resolve) => setTimeout(resolve, 10));
console.log('the phone got:', got.join(', '));
await first.close();
await second.close();
```

```text output
the phone got: message
```
