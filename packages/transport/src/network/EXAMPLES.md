# Examples: `@webkrnl/transport`

The Network sends requests for every subsystem: with timeouts, retries, a shared fetch for identical requests, a cache, a circuit breaker and interceptors. These examples give the Network a fake `fetch`, so they run in every sandbox without a server.

## Retry a busy server

<!-- example id="transport/network-retries" runtime="any" -->

A product API answers `503` under load. The Network waits (it honours `Retry-After`) and sends the `GET` again. A `POST` retries only with an idempotency key, so a payment is never sent twice by accident.

```ts file=main.ts
import { Kernel } from '@webkrnl/core';
import { NETWORK_ID, createNetwork, type INetworkControl } from '@webkrnl/transport';

const seen = new Set<string>();
// A fake server: the first request to each URL gets 503.
const fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
  const request = new Request(input, init);
  if (!seen.has(request.url)) {
    seen.add(request.url);
    return new Response('busy', { status: 503, headers: { 'retry-after': '0' } });
  }
  return Response.json({ ok: true, key: request.headers.get('idempotency-key') });
};

const kernel = new Kernel([
  createNetwork({ baseUrl: 'https://api.shop.example/', fetch, retry: { baseMs: 1 } }),
]);
await kernel.start();
const { commands } = kernel.unit<INetworkControl>(NETWORK_ID).control!;

const products = await commands.get('/products');
console.log('GET attempts:', products.attempts);

const pay = await commands.post<{ key: string }>(
  '/payments',
  { amount: 30 },
  { idempotencyKey: 'order-42' },
);
console.log('POST attempts:', pay.attempts, 'key:', pay.data.key);
await kernel.stop();
```

```text output
GET attempts: 2
POST attempts: 2 key: order-42
```

## Add a header to every request

<!-- example id="transport/network-interceptors" runtime="any" -->

An app sends its version with each request, and logs slow responses. Interceptors do both without touching the callers. Auth uses the same mechanism for its tokens.

```ts file=main.ts
import { Kernel } from '@webkrnl/core';
import { NETWORK_ID, createNetwork, type INetworkControl } from '@webkrnl/transport';

const fetch = async (input: RequestInfo | URL, init?: RequestInit) =>
  Response.json({ version: new Request(input, init).headers.get('x-app-version') });

const kernel = new Kernel([createNetwork({ baseUrl: 'https://api.shop.example/', fetch })]);
await kernel.start();
const { commands } = kernel.unit<INetworkControl>(NETWORK_ID).control!;

const remove = commands.intercept({
  request: (request) => ({ ...request, headers: { ...request.headers, 'x-app-version': '2.4.0' } }),
  response: (response) =>
    void console.log('response:', response.status, new URL(response.url).pathname),
});
const { data } = await commands.get<{ version: string }>('/status');
console.log('server saw version:', data.version);

remove();
console.log(
  'after removal:',
  (await commands.get<{ version: string | null }>('/status')).data.version,
);
await kernel.stop();
```

```text output
response: 200 /status
server saw version: 2.4.0
after removal: null
```
