# Examples: the Cache API transactions of `@webkrnl/state`

A `CacheTransaction` buffers the writes and deletes of the Cache API backend, then applies them on `commit`. The Cache API gives only the `best-effort` strength. A rollback drops the buffered operations, so nothing reaches the cache.

## Drop a group of writes

<!-- example id="state/storage-cache-transaction" runtime="browser" -->

A sync step writes two responses, then sees that the server sent a stale batch. It rolls the transaction back, and the cache keeps its old content.

```ts file=main.ts
import { CacheBackend, buildCanonicalKey } from '@webkrnl/state';

const backend = new CacheBackend({ cacheName: 'batch' });
await backend.initialize();
const key = (name: string) =>
  buildCanonicalKey({
    domain: 'news',
    platform: 'browser',
    platformVersion: 1,
    callingModule: 'sync',
    actualKey: name,
  });
const response = (title: string) => ({
  payload: JSON.stringify({ title }),
  schema_version: 1,
  written_at: 1,
  expires_at: null,
  weight: 1,
  backend: 'cache' as const,
});

const kept = await backend.beginTransaction('best-effort');
await backend.write(key('a'), response('Kept'), { transactionId: kept.id });
await kept.commit();

const stale = await backend.beginTransaction('best-effort');
await backend.write(key('a'), response('Stale'), { transactionId: stale.id });
await backend.write(key('b'), response('Stale too'), { transactionId: stale.id });
await stale.rollback();

console.log('a:', JSON.parse((await backend.read(key('a')))!.payload).title);
console.log('b:', await backend.read(key('b')));
await backend.close();
```

```text output
a: Kept
b: null
```
