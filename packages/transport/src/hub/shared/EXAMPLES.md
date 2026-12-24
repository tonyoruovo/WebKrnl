# Examples: the helpers that the hub page and the client share

`originAllowed` checks an origin against the allowed list, and `readPartitionId` reads the partition of a storage access.

## Check which origins may use the hub

<!-- example id="transport/hub-origin-allowlist" runtime="any" -->

The hub and the client accept messages only from the origins of the site. A wildcard covers the subdomains at any depth, but not look-alike domains.

```ts file=main.ts
import { originAllowed } from '@webkrnl/transport';

const site = ['https://example.com', 'https://*.example.com'];
for (const origin of [
  'https://example.com',
  'https://shop.example.com',
  'https://eu.shop.example.com',
  'http://shop.example.com',
  'https://example.com.evil.test',
]) {
  console.log(originAllowed(origin, site) ? 'allowed' : 'refused', origin);
}
```

```text output
allowed https://example.com
allowed https://shop.example.com
allowed https://eu.shop.example.com
refused http://shop.example.com
refused https://example.com.evil.test
```
