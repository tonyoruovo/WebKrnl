# Examples: `@webkrnl/next`

`createNextHandlers` returns the route handlers of the HTTP fallback for the App Router of Next.

## The route of the HTTP fallback

<!-- example id="next/route" runtime="any" -->

In Next, `app/global/[...webkrnl]/route.ts` exports `GET` and `POST`. Here the example calls them with requests, as Next does, so it runs anywhere.

```ts file=main.ts
import { createNextHandlers } from '@webkrnl/next';
import { createServerCore } from '@webkrnl/server-core';

const core = createServerCore({ authenticate: ({ token }) => (token ? { userId: token } : null) });
export const { GET, POST } = createNextHandlers(core);

const headers = { authorization: 'Bearer alice' };
const poll = await GET(
  new Request('https://app.example/global/poll?channels=platform:global', { headers }),
);
console.log('poll:', poll.status, JSON.stringify(await poll.json()));
const bad = await POST(
  new Request('https://app.example/global/publish', { method: 'POST', headers, body: '{}' }),
);
console.log('publish without a channel:', bad.status);
console.log('another path:', (await GET(new Request('https://app.example/global/other'))).status);
await core.close();
```

```text output
poll: 200 {"envelopes":[],"cursor":"0"}
publish without a channel: 400
another path: 404
```
