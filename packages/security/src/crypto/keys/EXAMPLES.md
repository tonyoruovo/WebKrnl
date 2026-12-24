# Examples: the key store of `@webkrnl/security`

The key store makes, keeps, rotates and forgets the keys of Crypto. The keys come from the device, from material that the app gives, or from a server.

## Rotate the encryption key

<!-- example id="security/crypto-rotate-keys" runtime="any" -->

A security policy asks for a new key every quarter. After `rotate`, new tokens use the new key, and tokens from before still decrypt.

```ts file=main.ts
import { Kernel } from '@webkrnl/core';
import { CRYPTO_ID, createCrypto, type ICryptoControl } from '@webkrnl/security';

const kernel = new Kernel([createCrypto({ hosts: ['virtual'], indexedDB: null })]);
await kernel.start();
const { commands, views } = kernel.unit<ICryptoControl>(CRYPTO_ID).control!;

const old = await commands.encrypt('Q3 report');
const newKeyId = await commands.rotate('encrypt');
const fresh = await commands.encrypt('Q4 report');

console.log('new token uses the new key:', fresh.split('.')[1] === newKeyId);
console.log('old token still decrypts:', await commands.decrypt(old));
console.log('keys kept:', views.state.getSnapshot().keys);
await kernel.stop();
```

```text output
new token uses the new key: true
old token still decrypts: Q3 report
keys kept: 4
```

## Use keys from your server

<!-- example id="security/crypto-injected-keys" runtime="any" -->

Two devices of one user must read the same encrypted data, so the server gives the key material. Here two kernels stand in for two devices that got the same material.

```ts file=main.ts
import { Kernel } from '@webkrnl/core';
import { CRYPTO_ID, createCrypto, toBase64Url, type ICryptoControl } from '@webkrnl/security';

// In an app, this comes from your server. It must be 32 random bytes.
const encrypt = toBase64Url(new Uint8Array(32).fill(42));

async function device() {
  const kernel = new Kernel([
    createCrypto({ hosts: ['virtual'], indexedDB: null, keys: { kind: 'material', encrypt } }),
  ]);
  await kernel.start();
  return { kernel, crypto: kernel.unit<ICryptoControl>(CRYPTO_ID).control! };
}

const laptop = await device();
const phone = await device();
const token = await laptop.crypto.commands.encrypt('Shopping list: eggs, tea');
console.log('phone reads:', await phone.crypto.commands.decrypt(token));
console.log(
  'same key id:',
  laptop.crypto.views.state.getSnapshot().active?.encrypt ===
    phone.crypto.views.state.getSnapshot().active?.encrypt,
);
await laptop.kernel.stop();
await phone.kernel.stop();
```

```text output
phone reads: Shopping list: eggs, tea
same key id: true
```

## Erase data by forgetting the keys

<!-- example id="security/crypto-forget-keys" runtime="any" -->

When a user closes the account, `forget` deletes the keys and makes new ones. Every value that the old keys encrypted becomes unreadable at once, even copies in caches and backups (crypto-shredding).

```ts file=main.ts
import { Kernel } from '@webkrnl/core';
import { CRYPTO_ID, UnknownKeyError, createCrypto, type ICryptoControl } from '@webkrnl/security';

const kernel = new Kernel([createCrypto({ hosts: ['virtual'], indexedDB: null })]);
await kernel.start();
const { commands } = kernel.unit<ICryptoControl>(CRYPTO_ID).control!;

const token = await commands.encrypt('Medical history');
await commands.forget();

try {
  await commands.decrypt(token);
} catch (error) {
  console.log('old data readable:', !(error instanceof UnknownKeyError));
}
const fresh = await commands.encrypt('New account');
console.log('new keys work:', await commands.decrypt(fresh));
await kernel.stop();
```

```text output
old data readable: false
new keys work: New account
```
