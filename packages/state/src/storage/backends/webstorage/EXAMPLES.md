# Examples: the Web Storage backends

`LocalStorageBackend` and `SessionStorageBackend` keep envelopes as JSON text in `localStorage` and `sessionStorage`. They exist only on the main thread, so the Storage coordinator uses them after a failover from the worker. Their transactions are `compensating`: a failed commit restores a snapshot. The examples of each backend are in its folder.

## Check a backend option that comes from a file

<!-- example id="state/storage-web-storage-validators" runtime="any" -->

An app reads its storage options from a JSON file. The validators check the kind of Web Storage and the quota recovery policy before the app creates a backend.

```ts file=main.ts
import { isQuotaRecoveryPolicy, isWebStorageKind } from '@webkrnl/state';

console.log(isWebStorageKind('sessionstorage'));
console.log(isWebStorageKind('cookies'));
console.log(isQuotaRecoveryPolicy('ttl-then-lru'));
console.log(isQuotaRecoveryPolicy('drop-all'));
```

```text output
true
false
true
false
```
