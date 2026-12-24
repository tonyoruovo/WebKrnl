# Examples: `@webkrnl/transport`

Window scope: broadcasts that reach every tab of a site, across its subdomains. The package has the hub page for the apex, the client that each tab runs, and the `window` transport subsystem that connects the client to the kernel.

## Check a value that comes from another frame

<!-- example id="transport/hub-validators" runtime="any" -->

The hub page and the clients talk through `postMessage`, so a message can come from any frame. The validators of the package tell the messages and the values of the hub from anything else.

```ts file=main.ts
import { isHubMessage, isHubPartition, isWindowMode } from '@webkrnl/transport';

console.log(isHubMessage({ type: 'hello' }));
console.log(isWindowMode('iframe'));
console.log(isWindowMode('IFRAME'));
console.log(isHubPartition('partitioned'));
```

```text output
false
true
false
true
```
