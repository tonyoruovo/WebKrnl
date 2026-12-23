# Examples: the reachability probe of `@webkrnl/global-state`

`createReachabilityProbe` is a feature of Global State. It requests a URL that the application gives, and Global State shows `online: false` while the server does not answer, with no tab switch (CC-15).

## Show "offline" when the server stops answering

<!-- example id="global-state/reachability" runtime="any" -->

The browser still reports a connection, but the health endpoint of the application stops answering. The probe sets `reachable: false`, so `online` becomes `false`. When the server answers again, `online` comes back. Here a fake `fetch` plays the server, and the app calls `check()` in place of the wait for the interval.

```ts file=main.ts
import { Kernel } from '@webkrnl/core';
import {
  createGlobalState,
  createReachabilityProbe,
  createStaticEnvironment,
  type IGlobalStateControl,
  type IReachabilityControl,
} from '@webkrnl/global-state';

let serverUp = true;
const environment = createStaticEnvironment(); // the browser reports a connection
const kernel = new Kernel([
  createGlobalState({
    environment,
    tabIdentity: false,
    tabCount: false,
    features: [
      createReachabilityProbe({
        url: 'https://api.example.com/health',
        environment,
        fetch: async () => {
          if (!serverUp) throw new TypeError('Failed to fetch');
          return { type: 'opaque' }; // any answer counts, also a 404 or a 500
        },
      }),
    ],
  }),
]);
await kernel.start();
const globalState = kernel.unit<IGlobalStateControl>('global-state').control!;
const probe = kernel.unit<IReachabilityControl>('global-state/reachability').control!;
const show = (label: string) => {
  const { online, reachable } = globalState.views.state.getSnapshot();
  console.log(`${label}: online=${online} reachable=${reachable}`);
};

await probe.commands.check();
show('server up');
serverUp = false;
await probe.commands.check();
show('server down');
console.log('failures:', probe.views.state.getSnapshot().failures);
serverUp = true;
await probe.commands.check();
show('server up again');
await kernel.stop();
```

```text output
server up: online=true reachable=true
server down: online=false reachable=false
failures: 1
server up again: online=true reachable=true
```

## Refuse a local URL

<!-- example id="global-state/reachability-url" runtime="any" -->

The probe must check a server that the users reach, so it refuses `localhost` and the loopback addresses. `isProbeUrl` checks a value first, for example a value from a configuration file.

```ts file=main.ts
import { ProbeUrlError, createReachabilityProbe, isProbeUrl } from '@webkrnl/global-state';

console.log(isProbeUrl('https://api.example.com/health'));
console.log(isProbeUrl('http://127.0.0.1:8080/health'));
try {
  createReachabilityProbe({ url: 'http://localhost:3000/health' });
} catch (error) {
  if (error instanceof ProbeUrlError) console.log(error.reason);
}
```

```text output
true
false
localhost is a local host. Use the address of a server that the users reach.
```
