# Examples: `@webkrnl/state`

Sync keeps the changes of the user in an outbox until the server confirms each one, exactly once. These examples use a fake server through the Network's `fetch`, and the outbox in memory, so they run in every sandbox. In an app, add Storage, and the outbox survives a reload.

## Let the user choose in a conflict

<!-- example id="state/sync-manual-conflict" runtime="any" -->

Two people edit the same document. The server answers `409` with its version. With the `manual` strategy, the change waits in `conflicts` until the user chooses.

```ts file=main.ts
import { defineGroup, Kernel } from '@webkrnl/core';
import { createNetwork } from '@webkrnl/transport';
import { SYNC_ID, createSync, type ISyncControl } from '@webkrnl/state';

let serverTitle = 'Plan (edited by Bo)';
// A fake server: a request without "x-force" conflicts.
const fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const request = new Request(input, init);
  if (request.headers.get('x-force') !== '1') {
    return Response.json({ title: serverTitle }, { status: 409 });
  }
  serverTitle = ((await request.json()) as { title: string }).title;
  return new Response(null, { status: 204 });
};

const kernel = new Kernel([
  defineGroup({
    id: 'transport',
    members: [createNetwork({ baseUrl: 'https://api.docs.example/', fetch })],
  }),
  createSync({ intervalMs: false }),
]);
await kernel.start();
const sync = kernel.unit<ISyncControl>(SYNC_ID).control!;

const docs = sync.commands.entity<{ title: string }>({
  name: 'docs',
  conflict: 'manual',
  push: async (change, { network }) => {
    const response = await network.commands.request<{ title: string }>({
      url: `/docs/${change.entityId}`,
      method: 'PUT',
      body: change.data,
      idempotencyKey: change.id,
      headers: change.force ? { 'x-force': '1' } : {},
      allowErrorStatus: true,
    });
    if (response.status === 409) return { conflict: response.data };
    return undefined;
  },
});

await docs.update('d1', { title: 'Plan (edited by Ada)' });
while (sync.views.state.getSnapshot().conflicts === 0)
  await new Promise((resolve) => setTimeout(resolve, 5));
const [conflict] = docs.pending();
console.log('mine:', conflict!.data?.title);
console.log('server:', conflict!.remote?.title);

await sync.commands.resolve(conflict!.id, { data: { title: 'Plan (Ada and Bo)' } });
while (sync.commands.outbox().length > 0) await new Promise((resolve) => setTimeout(resolve, 5));
console.log('saved:', serverTitle);
await kernel.stop();
```

```text output
mine: Plan (edited by Ada)
server: Plan (edited by Bo)
saved: Plan (Ada and Bo)
```
