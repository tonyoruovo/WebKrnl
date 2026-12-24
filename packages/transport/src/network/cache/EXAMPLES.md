# Examples: the response cache of `@webkrnl/transport`

Network keeps responses in a cache in memory, and in Storage when Storage runs. A cached response can answer offline, and a stale one is checked again with its `ETag`.

## Cache a response, and check it with an ETag

<!-- example id="transport/network-cache-etag" runtime="any" -->

A settings screen loads the same data often. With `cache-first`, a fresh entry answers at once. When the entry is stale, the Network asks the server with `If-None-Match`, and a `304` reuses the cached body.

```ts file=main.ts
import { Kernel } from '@webkrnl/core';
import { NETWORK_ID, createNetwork, type INetworkControl } from '@webkrnl/transport';

let requests = 0;
const fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  requests++;
  const request = new Request(input, init);
  if (request.headers.get('if-none-match') === '"v1"') return new Response(null, { status: 304 });
  return Response.json({ theme: 'dark' }, { headers: { etag: '"v1"' } });
};

let clock = 0;
const kernel = new Kernel([
  createNetwork({ baseUrl: 'https://api.shop.example/', fetch, now: () => clock }),
]);
await kernel.start();
const { commands } = kernel.unit<INetworkControl>(NETWORK_ID).control!;

const options = { cache: 'cache-first', cacheTtlMs: 1000 } as const;
await commands.get('/settings', options);
const fresh = await commands.get('/settings', options);
console.log('fresh from cache:', fresh.fromCache, 'requests:', requests);

clock = 5000; // the entry is stale now
const checked = await commands.get<{ theme: string }>('/settings', options);
console.log(
  'revalidated:',
  checked.revalidated,
  'theme:',
  checked.data.theme,
  'requests:',
  requests,
);
await kernel.stop();
```

```text output
fresh from cache: true requests: 1
revalidated: true theme: dark requests: 2
```

## Show cached data when offline

<!-- example id="transport/network-offline" runtime="any" -->

A news app keeps working in a tunnel. With `network-first`, the Network uses the cache when the platform is offline. A request without a cached answer fails at once with `OfflineError`.

```ts file=main.ts
import { Kernel } from '@webkrnl/core';
import { createState, createStaticEnvironment } from '@webkrnl/state';
import { NETWORK_ID, OfflineError, createNetwork, type INetworkControl } from '@webkrnl/transport';

const fetch = async () => Response.json(['Rain at noon', 'Market opens']);
const environment = createStaticEnvironment();
const kernel = new Kernel([
  createState({ device: { environment }, settings: false, storage: false, sync: false }),
  createNetwork({ baseUrl: 'https://news.example/', fetch }),
]);
await kernel.start();
const { commands, views } = kernel.unit<INetworkControl>(NETWORK_ID).control!;

await commands.get('/headlines', { cache: 'network-first' });
environment.set({ online: false });
await new Promise((resolve) => setTimeout(resolve, 0));
console.log('online:', views.state.getSnapshot().online);

const headlines = await commands.get<string[]>('/headlines', { cache: 'network-first' });
console.log('from cache:', headlines.fromCache, 'first:', headlines.data[0]);
try {
  await commands.get('/weather');
} catch (error) {
  console.log('no cache:', error instanceof OfflineError);
}
await kernel.stop();
```

```text output
online: false
from cache: true first: Rain at noon
no cache: true
```
