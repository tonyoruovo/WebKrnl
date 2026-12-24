# Examples: the outbox of `@webkrnl/state`

The outbox keeps the changes that wait for the server. It merges the changes to one record, and it sends them in the order they were made.

## Work offline, then send everything once

<!-- example id="state/sync-offline-outbox" runtime="any" -->

A to-do app works on a train. The changes wait in the outbox, and changes to one item merge. The pending work in Global State shows what waits. Back online, Sync sends each change once, even when a response is lost and the request is sent again.

```ts file=main.ts
import { defineGroup, Kernel } from '@webkrnl/core';
import {
  DEVICE_ID,
  createDevice,
  createStaticEnvironment,
  type IDeviceControl,
} from '@webkrnl/state';
import { createNetwork } from '@webkrnl/transport';
import { SYNC_ID, createSync, type ISyncControl } from '@webkrnl/state';

const applied = new Set<string>(); // the idempotency keys that the server applied
let requests = 0;
let dropNext = true;
// A fake server: it applies each key once, and loses its first response.
const fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  requests++;
  applied.add(new Request(input, init).headers.get('idempotency-key')!);
  if (dropNext) {
    dropNext = false;
    throw new TypeError('connection reset');
  }
  return new Response(null, { status: 204 });
};

const environment = createStaticEnvironment({ online: false });
const kernel = new Kernel([
  createDevice({ environment }),
  defineGroup({
    id: 'transport',
    members: [createNetwork({ baseUrl: 'https://api.todo.example/', fetch, retry: { baseMs: 1 } })],
  }),
  createSync({ intervalMs: false, retry: { baseMs: 1 } }),
]);
await kernel.start();
const sync = kernel.unit<ISyncControl>(SYNC_ID).control!;
const globalState = kernel.unit<IDeviceControl>(DEVICE_ID).control!;

const todos = sync.commands.entity<{ title: string }>({
  name: 'todos',
  push: async (change, { network }) => {
    await network.commands.request({
      url: `/todos/${change.entityId}`,
      method: change.op === 'delete' ? 'DELETE' : 'PUT',
      body: change.data ?? undefined,
      idempotencyKey: change.id, // the server applies a key once
    });
  },
});

await todos.create('t1', { title: 'Tea' });
await todos.update('t1', { title: 'Green tea' }); // merges into the create
await todos.create('t2', { title: 'Cups' });
console.log('waiting:', sync.views.state.getSnapshot().pending);
console.log(
  'shown to the user:',
  globalState.views.state
    .getSnapshot()
    .pending?.map((w) => w.label)
    .join(', '),
);

environment.set({ online: true });
while (sync.commands.outbox().length > 0) await new Promise((resolve) => setTimeout(resolve, 5));
console.log('requests:', requests, 'changes applied:', applied.size);
console.log('still shown:', globalState.views.state.getSnapshot().pending?.length);
await kernel.stop();
```

```text output
waiting: 2
shown to the user: 2 changes to todos waiting
requests: 3 changes applied: 2
still shown: 0
```
