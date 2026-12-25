# Cookbook: offline work

Tasks about the network and the changes of the user.

## Keep a change while offline, and send it when online

<!-- example id="bible/offline-change" runtime="any" -->

A notes app saves a note while the device is offline. Sync keeps the change in its outbox, and sends it once when Device reports that the device is online again. A fake `fetch` stands in for the server, and a static environment stands in for the browser.

```ts file=main.ts
import { createStaticEnvironment } from '@webkrnl/state';
import { assertControlInterface, createPlatform } from '@webkrnl/platform';

interface INote {
  readonly text: string;
}

const server = new Map<string, unknown>();
const fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const request = new Request(input, init);
  server.set(new URL(request.url).pathname, await request.json());
  return Response.json({ ok: true });
};
const environment = createStaticEnvironment({ online: false });

const platform = createPlatform({
  appName: 'notes',
  routes: null,
  persistence: false,
  branding: { translation: false },
  state: { device: { environment }, sync: { intervalMs: false } },
  transport: {
    network: { fetch, baseUrl: 'http://localhost/' },
  },
});
await platform.start();
const sync = platform.controls['state/sync'];
assertControlInterface(sync);

const notes = sync.commands.entity<INote>({
  name: 'notes',
  push: async (change, { network }) => {
    await network.commands.request({
      url: `/api/notes/${encodeURIComponent(change.entityId)}`,
      method: 'PUT',
      body: change.data ?? undefined,
      idempotencyKey: change.id,
    });
  },
});

/** Resolves when nothing waits in the outbox. */
const sent = () =>
  new Promise<void>((resolve) => {
    const check = () => {
      if ((sync.views.state.getSnapshot().pending ?? 0) > 0) return;
      stop();
      resolve();
    };
    const stop = sync.views.state.subscribe(check);
    check();
  });

await notes.create('n1', { text: 'Buy tea' });
console.log('offline, waiting:', sync.views.state.getSnapshot().pending);
console.log('notes on the server:', server.size);

environment.set({ online: true });
await sent();
console.log('online, waiting:', sync.views.state.getSnapshot().pending);
console.log('on the server:', JSON.stringify(server.get('/api/notes/n1')));
await platform.stop();
```

```text output
offline, waiting: 1
notes on the server: 0
online, waiting: 0
on the server: {"text":"Buy tea"}
```
