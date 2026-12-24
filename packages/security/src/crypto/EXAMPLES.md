# Examples: `@webkrnl/security`

Crypto owns the keys of the platform. It encrypts, tags, signs and hashes with non-extractable keys that persist in IndexedDB. In an app, keep the default hosts, so the work runs in a shared worker. These examples use the main thread (`hosts: ['virtual']`) and keep the keys in memory (`indexedDB: null`), so they run in every sandbox.

## Encrypt a value before you store it

<!-- example id="security/crypto-encrypt-a-value" runtime="any" -->

A notes app encrypts a note before it leaves the main thread. The token names its key, and each call uses a new random IV, so the same text gives a different token each time.

```ts file=main.ts
import { Kernel } from '@webkrnl/core';
import { CRYPTO_ID, createCrypto, type ICryptoControl } from '@webkrnl/security';

const kernel = new Kernel([createCrypto({ hosts: ['virtual'], indexedDB: null })]);
await kernel.start();
const { commands } = kernel.unit<ICryptoControl>(CRYPTO_ID).control!;

const note = 'Door code: 4512';
const first = await commands.encrypt(note);
const second = await commands.encrypt(note);

console.log('token format:', first.split('.').length === 4 && first.startsWith('v1.'));
console.log('same text, different tokens:', first !== second);
console.log('decrypted:', await commands.decrypt(first));
await kernel.stop();
```

```text output
token format: true
same text, different tokens: true
decrypted: Door code: 4512
```

## Sign a request for your server

<!-- example id="security/crypto-sign-a-request" runtime="any" -->

The device sends its public key to the server one time. After that, it signs each sensitive request, and the server checks the signature with the public key.

```ts file=main.ts
import { Kernel } from '@webkrnl/core';
import { CRYPTO_ID, createCrypto, type ICryptoControl } from '@webkrnl/security';

const kernel = new Kernel([createCrypto({ hosts: ['virtual'], indexedDB: null })]);
await kernel.start();
const { commands } = kernel.unit<ICryptoControl>(CRYPTO_ID).control!;

const publicKey = await commands.publicKey(); // POST it to /api/devices
console.log('public key:', publicKey.kty, publicKey.crv, 'private part sent:', 'd' in publicKey);

const body = JSON.stringify({ transfer: 250, to: 'savings' });
const signature = await commands.sign(body);
console.log('valid:', await commands.verify(body, signature));
console.log('changed body valid:', await commands.verify(body.replace('250', '2500'), signature));
await kernel.stop();
```

```text output
public key: EC P-256 private part sent: false
valid: true
changed body valid: false
```
