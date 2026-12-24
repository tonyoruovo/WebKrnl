# Examples: the IndexedDB transactions of `@webkrnl/state`

An `IDBTransaction` of the IndexedDB backend buffers writes and deletes, then commits them in one native transaction, or rolls them back.

## Commit or roll back

<!-- example id="state/storage-idb-transaction" runtime="browser" -->

A transfer between two envelopes must apply fully or not at all. IndexedDB applies the buffered operations in one real transaction.

```ts file=main.ts
import { IDBBackend, buildCanonicalKey } from '@webkrnl/state';

const backend = new IDBBackend({ dbName: 'budget' });
await backend.initialize();
const key = (name: string) =>
  buildCanonicalKey({
    domain: 'budget',
    platform: 'browser',
    platformVersion: 1,
    callingModule: 'pots',
    actualKey: name,
  });
const pot = (amount: number) => ({
  payload: String(amount),
  schema_version: 1,
  written_at: Date.now(),
  expires_at: null,
  weight: 1,
  backend: 'indexeddb' as const,
});

const failed = await backend.beginTransaction();
await backend.write(key('food'), pot(70), { transactionId: failed.id });
await failed.rollback();
console.log('after rollback:', await backend.read(key('food')));

const ok = await backend.beginTransaction('serializable');
await backend.write(key('food'), pot(70), { transactionId: ok.id });
await backend.write(key('fun'), pot(30), { transactionId: ok.id });
await ok.commit();
console.log(
  'after commit:',
  (await backend.read(key('food')))?.payload,
  (await backend.read(key('fun')))?.payload,
);
await backend.close();
```

```text output
after rollback: null
after commit: 70 30
```
