# Examples: the Crypto processor of `@webkrnl/security`

The Crypto processor runs the operations of Crypto in a shared worker, a dedicated worker or the page. It hashes, encrypts, signs and checks.

## Hash a value

<!-- example id="security/crypto-hash" runtime="any" -->

A cache keys large queries by their digest, so the cache key has a fixed length.

```ts file=main.ts
import { Kernel } from '@webkrnl/core';
import { CRYPTO_ID, createCrypto, type ICryptoControl } from '@webkrnl/security';

const kernel = new Kernel([createCrypto({ hosts: ['virtual'], indexedDB: null })]);
await kernel.start();
const { commands } = kernel.unit<ICryptoControl>(CRYPTO_ID).control!;

const query = JSON.stringify({ table: 'orders', where: { status: 'open' }, order: 'date' });
const key = await commands.hash(query);
console.log('cache key:', key.slice(0, 16), `(${key.length} hex digits)`);
console.log('sha-256 of "abc":', await commands.hash('abc'));
await kernel.stop();
```

```text output
cache key: d683e82e449817fa (64 hex digits)
sha-256 of "abc": ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad
```
