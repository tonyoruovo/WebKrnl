# Examples: the Web Storage transactions of `@webkrnl/state`

A `WebStorageTransaction` buffers writes, and a failed commit restores a snapshot. `rollback(predicate)` drops some buffered operations and keeps the transaction open.

## Roll back part of a transaction

<!-- example id="state/storage-local-storage-transaction" runtime="browser" -->

A settings import buffers several writes, then drops the ones that the user did not confirm. `rollback(predicate)` removes the matching operations and keeps the transaction open.

```ts file=main.ts
import { LocalStorageBackend, buildCanonicalKey } from '@webkrnl/state';

const backend = new LocalStorageBackend({ keyPrefix: 'app:' });
await backend.initialize();
const key = (name: string) =>
  buildCanonicalKey({
    domain: 'app',
    platform: 'browser',
    platformVersion: 1,
    callingModule: 'settings',
    actualKey: name,
  });
const setting = (value: string) => ({
  payload: JSON.stringify(value),
  schema_version: 1,
  written_at: 1,
  expires_at: null,
  weight: 1,
  backend: 'localstorage' as const,
});

const tx = await backend.beginTransaction('compensating');
await backend.write(key('theme'), setting('dark'), { transactionId: tx.id });
await backend.write(key('language'), setting('fr'), { transactionId: tx.id });
const removed = await tx.rollback((op) => op.key === key('language'));
await tx.commit();

console.log('removed:', removed.length);
console.log('theme:', (await backend.read(key('theme')))?.payload);
console.log('language:', await backend.read(key('language')));
await backend.close();
```

```text output
removed: 1
theme: "dark"
language: null
```
