# Examples: the OPFS backend

The OPFS backend keeps each entry in a file of the Origin Private File System. In a worker it uses fast synchronous file handles. On the main thread it uses writable streams. A write-ahead log makes its transactions `compensating`: after a crash, the next start completes or undoes them.

## Keep large values in files

<!-- example id="state/storage-opfs-files" runtime="browser" -->

A photo editor keeps large drafts. OPFS stores each one as a file, so a large value does not slow down other reads.

```ts file=main.ts
import { OPFSBackend, buildCanonicalKey } from '@webkrnl/state';

const backend = new OPFSBackend({ rootDirName: 'editor' });
const probe = await backend.probe();
console.log('available:', probe.available);
await backend.initialize();

const key = buildCanonicalKey({
  domain: 'editor',
  platform: 'browser',
  platformVersion: 1,
  callingModule: 'drafts',
  actualKey: 'beach',
});
const big = 'pixel'.repeat(20_000);
await backend.write(key, {
  payload: big,
  schema_version: 1,
  written_at: 1,
  expires_at: null,
  weight: 1,
  backend: 'opfs',
});

const read = await backend.read(key);
console.log('read length:', read?.payload.length);
console.log('entries:', await backend.count('editor:browser:1:drafts:'));
await backend.delete(key);
console.log('after delete:', await backend.count());
await backend.close();
```

```text output
available: true
read length: 100000
entries: 1
after delete: 0
```
