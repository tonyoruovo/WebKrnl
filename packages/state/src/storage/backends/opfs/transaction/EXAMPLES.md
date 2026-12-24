# Examples: the OPFS transactions of `@webkrnl/state`

An `OPFSTransaction` writes a write-ahead log first, so a failed commit can undo every write of the group. It gives the `compensating` strength.

## Undo a group of writes

<!-- example id="state/storage-opfs-transaction" runtime="browser" -->

An import writes several files. When one step fails, a rollback leaves the folder as it was. OPFS transactions are `compensating`, so ask for that strength.

```ts file=main.ts
import { OPFSBackend, buildCanonicalKey } from '@webkrnl/state';

const backend = new OPFSBackend({ rootDirName: 'import' });
await backend.initialize();
const key = (name: string) =>
  buildCanonicalKey({
    domain: 'editor',
    platform: 'browser',
    platformVersion: 1,
    callingModule: 'import',
    actualKey: name,
  });
const file = {
  payload: 'data',
  schema_version: 1,
  written_at: 1,
  expires_at: null,
  weight: 1,
  backend: 'opfs' as const,
};

const tx = await backend.beginTransaction('compensating');
await backend.write(key('a'), file, { transactionId: tx.id });
await backend.write(key('b'), file, { transactionId: tx.id });
console.log('strength:', tx.strength, 'buffered:', tx.operations.length);
await tx.rollback();
console.log('files after rollback:', await backend.count());
await backend.close();
```

```text output
strength: compensating buffered: 2
files after rollback: 0
```
