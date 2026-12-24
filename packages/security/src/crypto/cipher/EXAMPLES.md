# Examples: the cipher functions of `@webkrnl/security`

The cipher functions encrypt, decrypt, sign with HMAC and check an HMAC with a `CryptoKey` that you give. The Crypto processor uses them with the keys of its key store.

## Encrypt without the subsystem

<!-- example id="security/crypto-cipher-functions" runtime="any" -->

A tool, or the Storage coordinator, opens the key store itself and uses the cipher functions. They make the same tokens as the Crypto subsystem, with no message to a worker.

```ts file=main.ts
import { KeyStore, decryptText, encryptText, hmacText, verifyHmacText } from '@webkrnl/security';

// No IndexedDB factory: the keys stay in memory.
const keys = await KeyStore.open({ source: { kind: 'device' } }, undefined);

const token = await encryptText(keys, 'Door code: 4512');
console.log('token format:', token.startsWith('v1.') && token.split('.').length === 4);
console.log('decrypted:', await decryptText(keys, token));

const tag = await hmacText(keys, token);
console.log('tag valid:', await verifyHmacText(keys, token, tag));
console.log('changed data valid:', await verifyHmacText(keys, token + 'x', tag));
keys.clear();
```

```text output
token format: true
decrypted: Door code: 4512
tag valid: true
changed data valid: false
```
