# Examples: `@webkrnl/server-bun`

`createBunHandlers` returns the `fetch` and `websocket` handlers of `Bun.serve` for WebKrnl.

## WebKrnl and an application in one server

<!-- example id="server-bun/handlers" runtime="any" -->

The handlers answer the HTTP fallback of WebKrnl, and give the other paths to the application. In Bun, spread them into `Bun.serve({ port: 8080, ...handlers })`. Here the example calls `fetch` with requests and a stand-in for the server of Bun, so it runs anywhere.

```ts file=main.ts
import { createBunHandlers } from '@webkrnl/server-bun';
import { createServerCore } from '@webkrnl/server-core';

const core = createServerCore({ authenticate: ({ token }) => (token ? { userId: token } : null) });
const handlers = createBunHandlers(core, { fallback: () => new Response('the application') });
const server = { upgrade: () => false }; // Bun upgrades the socket; this stand-in refuses

const poll = await handlers.fetch(
  new Request('http://example.test/global/poll?channels=platform:global', {
    headers: { authorization: 'Bearer alice' },
  }),
  server,
);
console.log('poll:', poll!.status, JSON.stringify(await poll!.json()));
console.log(
  'app:',
  await (await handlers.fetch(new Request('http://example.test/'), server))!.text(),
);
console.log(
  'failed upgrade:',
  (await handlers.fetch(new Request('http://example.test/socket'), server))!.status,
);
console.log('largest frame:', handlers.websocket.maxPayloadLength);
await core.close();
```

```text output
poll: 200 {"envelopes":[],"cursor":"0"}
app: the application
failed upgrade: 400
largest frame: 1048576
```
