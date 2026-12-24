# Examples: the encodings of `@webkrnl/security`

Crypto turns bytes into text and back: UTF-8 for strings, base64url for ciphertexts and signatures, and hex for digests. `toHex` is the public one.

## Show a short fingerprint of a digest

<!-- example id="security/crypto-hex" runtime="any" -->

A support page shows the first bytes of a key fingerprint, so a user can compare it with the server. `toHex` writes two hex digits for each byte.

```ts file=main.ts
import { toHex } from '@webkrnl/security';

console.log(toHex(new Uint8Array([0, 15, 16, 255])));
const digest = new Uint8Array(
  await crypto.subtle.digest('SHA-256', new TextEncoder().encode('abc')),
);
console.log(toHex(digest.subarray(0, 4)));
```

```text output
000f10ff
ba7816bf
```
