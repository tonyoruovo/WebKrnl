# Examples: the circuit breakers of `@webkrnl/transport`

Network keeps one circuit breaker for each origin. After a number of failures in a row, the requests to that origin fail at once until a cool-down ends.

## Stop calling a service that is down

<!-- example id="transport/network-circuit-breaker" runtime="any" -->

A recommendations service is down. After 3 failures in a row, the breaker of its origin opens, and requests fail at once instead of waiting for timeouts. After the cool-down, one trial request closes it again.

```ts file=main.ts
import { Kernel } from '@webkrnl/core';
import {
  CircuitOpenError,
  NETWORK_ID,
  createNetwork,
  type INetworkControl,
} from '@webkrnl/transport';

let up = false;
let calls = 0;
const fetch = async () => {
  calls++;
  return up ? Response.json(['tea']) : new Response('down', { status: 502 });
};
let clock = 0;
const kernel = new Kernel([
  createNetwork({
    baseUrl: 'https://recs.example/',
    fetch,
    retry: { retries: 0 },
    now: () => clock,
    breaker: { threshold: 3, cooldownMs: 10_000 },
  }),
]);
await kernel.start();
const { commands, views } = kernel.unit<INetworkControl>(NETWORK_ID).control!;

for (let i = 0; i < 4; i++) {
  try {
    await commands.get('/for-you');
  } catch (error) {
    console.log(
      `request ${i + 1}:`,
      error instanceof CircuitOpenError ? 'refused at once' : 'failed',
    );
  }
}
console.log(
  'breaker:',
  views.state.getSnapshot().breakers?.['https://recs.example']?.state,
  'calls:',
  calls,
);

clock = 20_000;
up = true;
console.log('after the cool-down:', (await commands.get('/for-you')).ok);
await kernel.stop();
```

```text output
request 1: failed
request 2: failed
request 3: failed
request 4: refused at once
breaker: open calls: 3
after the cool-down: true
```
