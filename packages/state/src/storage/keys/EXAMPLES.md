# Examples: the canonical keys of `@webkrnl/state`

Every entry of Storage has a canonical key: the domain, the platform, its version, the calling module and the key of the app. The functions build, parse and prefix such keys.

## Build canonical keys

<!-- example id="state/storage-canonical-keys" runtime="any" -->

Every stored key is canonical: `<domain>:<platform>:<platformVersion>:<module>:<key>`. Storage builds them for you. The functions help when you inspect a backend or write a tool.

```ts file=main.ts
import { buildCanonicalKey, buildModulePrefix, parseCanonicalKey } from '@webkrnl/state';

const key = buildCanonicalKey({
  domain: 'shop',
  platform: 'browser',
  platformVersion: 1,
  callingModule: 'cart',
  actualKey: 'items',
});
console.log('key:', key);
console.log('module prefix:', buildModulePrefix('shop', 'browser', 1, 'cart'));
console.log('parsed module:', parseCanonicalKey(key)?.callingModule);
```

```text output
key: shop:browser:1:cart:items
module prefix: shop:browser:1:cart:
parsed module: cart
```
