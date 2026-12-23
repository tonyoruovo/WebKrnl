# Examples: the platform status of `@webkrnl/global-state`

`summarizeUnits` counts the units of the kernel by lifecycle. `derivePlatformStatus` turns that summary and the pending work into one status: `INITIALIZING`, `DEGRADED`, `BUSY` or `IDLE`.

## Tell the status of the platform from its units

<!-- example id="global-state/status" runtime="any" -->

A status bar shows one word for the whole platform. With 3 units that run and no pending work, the platform is idle. Above the busy threshold it is busy. A failed unit makes it degraded.

```ts file=main.ts
import { derivePlatformStatus, summarizeUnits } from '@webkrnl/global-state';

const summary = summarizeUnits({});
console.log(derivePlatformStatus(summary, 0, 50));
console.log(derivePlatformStatus(summary, 80, 50));
console.log(derivePlatformStatus({ ...summary, failed: 1 }, 0, 50));
```

```text output
IDLE
BUSY
DEGRADED
```
