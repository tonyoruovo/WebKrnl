# Examples: the `localStorage` backend of `@webkrnl/state`

`LocalStorageBackend` keeps envelopes in `localStorage`, so they survive a reload and are shared by the tabs of one origin. A key prefix keeps them apart from the other code of the page.

## Keep a preference across reloads

<!-- example id="state/storage-local-storage" runtime="browser" -->

A theme switch must keep its value after a reload. The backend writes the envelope as JSON text under the prefix.

```ts file=main.ts
import { LocalStorageBackend, buildCanonicalKey } from '@webkrnl/state';

const backend = new LocalStorageBackend({ keyPrefix: 'prefs:' });
await backend.initialize();
const key = buildCanonicalKey({
  domain: 'app',
  platform: 'browser',
  platformVersion: 1,
  callingModule: 'prefs',
  actualKey: 'theme',
});

await backend.write(key, {
  payload: '"dark"',
  schema_version: 1,
  written_at: 1,
  expires_at: null,
  weight: 1,
  backend: 'localstorage',
});
const entry = await backend.read(key);
console.log('theme:', JSON.parse(entry!.payload));
console.log('stored by:', entry!.backend);
await backend.delete(key);
await backend.close();
```

```text output
theme: dark
stored by: localstorage
```
