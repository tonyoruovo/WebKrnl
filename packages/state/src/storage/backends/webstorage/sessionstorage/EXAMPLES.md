# Examples: the `sessionStorage` backend of `@webkrnl/state`

`SessionStorageBackend` keeps envelopes in `sessionStorage`, so they last for one tab only.

## Keep data for one tab

<!-- example id="state/storage-session-storage" runtime="browser" -->

A checkout form keeps its progress for the current tab only. `sessionStorage` forgets it when the tab closes. The key prefix keeps the entries apart from other code on the page.

```ts file=main.ts
import { SessionStorageBackend, buildCanonicalKey } from '@webkrnl/state';

const backend = new SessionStorageBackend({ keyPrefix: 'shop:' });
await backend.initialize();
const key = buildCanonicalKey({
  domain: 'shop',
  platform: 'browser',
  platformVersion: 1,
  callingModule: 'checkout',
  actualKey: 'step',
});

await backend.write(key, {
  payload: '"address"',
  schema_version: 1,
  written_at: 1,
  expires_at: null,
  weight: 1,
  backend: 'sessionstorage',
});
console.log('step:', JSON.parse((await backend.read(key))!.payload));
console.log('raw key in sessionStorage:', sessionStorage.key(0));
await backend.close();
```

```text output
step: address
raw key in sessionStorage: shop:shop:browser:1:checkout:step
```
