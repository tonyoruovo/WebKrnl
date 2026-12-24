# Examples: the memory transactions of `@webkrnl/state`

A `MemoryTransaction` buffers the writes of the memory backend and applies them together. It gives the `best-effort` strength.

## Batch writes in a transaction

<!-- example id="state/storage-memory-transaction" runtime="any" -->

Writes with a `transactionId` wait in a buffer. `commit` applies them in one step. A partial `rollback` removes some of them first.

```ts file=main.ts
import { MemoryBackend, buildCanonicalKey } from '@webkrnl/state';

const backend = new MemoryBackend();
await backend.initialize();
const key = (name: string) =>
  buildCanonicalKey({
    domain: 'shop',
    platform: 'browser',
    platformVersion: 1,
    callingModule: 'cart',
    actualKey: name,
  });
const envelope = {
  payload: '1',
  schema_version: 1,
  written_at: 1,
  expires_at: null,
  weight: 1,
  backend: 'memory' as const,
};

const tx = await backend.beginTransaction();
await backend.write(key('tea'), envelope, { transactionId: tx.id });
await backend.write(key('cups'), envelope, { transactionId: tx.id });
console.log('buffered:', tx.operations.length, 'stored:', await backend.count());

await tx.rollback(key('cups'));
await tx.commit();
console.log('stored after commit:', await backend.count());
console.log('cups stored:', (await backend.read(key('cups'))) !== null);
await backend.close();
```

```text output
buffered: 2 stored: 0
stored after commit: 1
cups stored: false
```
