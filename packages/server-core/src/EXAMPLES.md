# Examples: `@webkrnl/server-core`

`createServerCore` is the server handler of the Global wire protocol. A binding gives it the sockets and the HTTP requests of its runtime. These examples feed it by hand, so they run anywhere.

## A Global broadcast reaches the other devices of the same user

<!-- example id="server-core/global-broadcast" runtime="any" -->

Alice has a laptop and a phone, and Bob has a tablet. The laptop sends a Global broadcast. The phone gets it, the laptop gets an acknowledgement, and the tablet of Bob gets nothing.

```ts file=main.ts
import { createServerCore } from '@webkrnl/server-core';

const core = createServerCore({
  authenticate: ({ token }) => (token === 'alice' || token === 'bob' ? { userId: token } : null),
});
const open = (name: string, token: string) => {
  const connection = core.connect(
    { send: (text) => console.log(`${name} <-`, JSON.parse(text).type), close: () => {} },
    new Request(`http://example.test/socket?access_token=${token}`),
  );
  connection.receive(JSON.stringify({ type: 'subscribe', topic: 'platform:global' }));
  return connection;
};
const laptop = open('laptop', 'alice');
open('phone', 'alice');
open('tablet', 'bob');
await new Promise((resolve) => setTimeout(resolve, 10)); // the subscriptions arrive first

const id = crypto.randomUUID();
laptop.receive(
  JSON.stringify({
    type: 'publish',
    topic: 'platform:global',
    data: {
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
    },
  }),
);
await new Promise((resolve) => setTimeout(resolve, 10));
await core.close();
```

```text output
phone <- message
laptop <- ack
```

## The HTTP fallback

<!-- example id="server-core/http-fallback" runtime="any" -->

A client whose socket cannot open uses HTTP. The first poll gives a cursor. A publish gets an acknowledgement, and the next poll gets the envelope.

```ts file=main.ts
import { createServerCore } from '@webkrnl/server-core';

const core = createServerCore({ authenticate: ({ token }) => (token ? { userId: token } : null) });
const headers = { authorization: 'Bearer alice', 'content-type': 'application/json' };
const call = async (path: string, init: RequestInit = {}) =>
  (await (await core.handleHttp(
    new Request(`http://example.test/global${path}`, { headers, ...init }),
  ))!.json()) as Record<string, unknown>;

const { cursor } = await call('/poll?channels=platform:global');
console.log('cursor:', cursor);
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
const published = await call('/publish', {
  method: 'POST',
  body: JSON.stringify({ channel: 'platform:global', envelope }),
});
console.log('ack is the messageId:', published.ack === id);
const next = await call(`/poll?channels=platform:global&cursor=${cursor}`);
console.log('envelopes after the cursor:', (next.envelopes as unknown[]).length);
console.log('another path:', await core.handleHttp(new Request('http://example.test/api/notes')));
await core.close();
```

```text output
cursor: 0
ack is the messageId: true
envelopes after the cursor: 1
another path: null
```
