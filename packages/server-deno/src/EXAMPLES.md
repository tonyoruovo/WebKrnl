# Examples: `@webkrnl/server-deno`

`createDenoHandler` returns the handler of `Deno.serve` for the socket and the HTTP fallback of WebKrnl.

## WebKrnl and an application in one handler

<!-- example id="server-deno/handler" runtime="any" -->

The handler answers the HTTP fallback of WebKrnl, and gives the other paths to the application. In Deno, give it to `Deno.serve({ port: 8080 }, handler)`. Here the example calls it with requests, so it runs anywhere.

```ts file=main.ts
import { createServerCore } from '@webkrnl/server-core';
import { createDenoHandler } from '@webkrnl/server-deno';

const core = createServerCore({ authenticate: ({ token }) => (token ? { userId: token } : null) });
const handler = createDenoHandler(core, {
  fallback: () => new Response('the application'),
});

const poll = await handler(
  new Request('http://example.test/global/poll?channels=platform:global', {
    headers: { authorization: 'Bearer alice' },
  }),
);
console.log('poll:', poll.status, JSON.stringify(await poll.json()));
console.log('app:', await (await handler(new Request('http://example.test/'))).text());
console.log(
  'socket without upgrade:',
  (await handler(new Request('http://example.test/socket'))).status,
);
await core.close();
```

```text output
poll: 200 {"envelopes":[],"cursor":"0"}
app: the application
socket without upgrade: 426
```
