# Examples: the value pipeline of `@webkrnl/state`

The pipeline turns a value into a stored payload and back: it validates with the schema, migrates old versions, and encrypts when the collection asks for it.

## Encrypt a collection

<!-- example id="state/storage-encrypted-collection" runtime="any" -->

A notes app keeps private notes. With `encrypt: true`, the coordinator encrypts each entry with the keys of `@webkrnl/security` and adds an HMAC tag. The backend never sees the text.

```ts file=main.ts
import { Kernel } from '@webkrnl/core';
import { STORAGE_ID, createStorage, useMemoryStore, type IStorageControl } from '@webkrnl/state';

const kernel = new Kernel([
  createStorage({
    domain: 'notes',
    hosts: ['virtual'],
    backends: ['memory'],
    keys: { source: { kind: 'device' }, database: 'examples-keys' },
    quota: false,
  }),
]);
await kernel.start();
const { commands } = kernel.unit<IStorageControl>(STORAGE_ID).control!;

const notes = commands.collection<string>({ name: 'notes', encrypt: true, compress: true });
await notes.set('door', 'The door code is 4512.');

// Look at what the backend stores.
const [envelope] = [...useMemoryStore()._store.values()];
const payload = envelope!.payload as string;
console.log('flags:', payload.split(':')[0]);
console.log('plain text stored:', payload.includes('4512'));
console.log('has a tag:', typeof envelope!.integrity === 'string');
console.log('read back:', await notes.get('door'));
await kernel.stop();
```

```text output
flags: ze
plain text stored: false
has a tag: true
read back: The door code is 4512.
```

## Check that Storage and Crypto use the same keys

<!-- example id="state/storage-key-check" runtime="any" -->

Storage must use the keys of Crypto, so that `crypto.forget()` also erases the encrypted data of Storage. Give both the same key source. Storage compares the key ids, and on a mismatch it refuses encrypted writes.

```ts file=main.ts
import { Kernel } from '@webkrnl/core';
import { createCrypto, toBase64Url, type TKeySource } from '@webkrnl/security';
import { STORAGE_ID, createStorage, type IStorageControl } from '@webkrnl/state';

// In an app, this material comes from your server. Each key is 32 random bytes.
const source: TKeySource = {
  kind: 'material',
  encrypt: toBase64Url(new Uint8Array(32).fill(1)),
  hmac: toBase64Url(new Uint8Array(32).fill(2)),
};

async function start(storageSource: TKeySource) {
  const kernel = new Kernel([
    createCrypto({ hosts: ['virtual'], indexedDB: null, keys: source }),
    createStorage({
      domain: 'notes',
      hosts: ['virtual'],
      backends: ['memory'],
      keys: { source: storageSource },
      quota: false,
    }),
  ]);
  await kernel.start();
  await new Promise((resolve) => setTimeout(resolve, 20)); // the check runs after Crypto starts
  return { kernel, storage: kernel.unit<IStorageControl>(STORAGE_ID).control! };
}

const same = await start(source);
console.log('same source:', same.storage.views.state.getSnapshot().keyCheck);
await same.kernel.stop();

const other = await start({
  kind: 'material',
  encrypt: toBase64Url(new Uint8Array(32).fill(9)),
  hmac: source.hmac,
});
console.log('other source:', other.storage.views.state.getSnapshot().keyCheck);
try {
  await other.storage.commands
    .collection<string>({ name: 'vault', encrypt: true })
    .set('pin', '1234');
} catch (error) {
  console.log('encrypted write:', (error as Error).name);
}
await other.kernel.stop();
```

```text output
same source: match
other source: mismatch
encrypted write: KeyMismatchError
```
