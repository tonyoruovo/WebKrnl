# Examples: the catalog compiler of `@webkrnl/branding`

`compileCatalog` parses the ICU messages of a catalog once, so that `t()` only formats them. Translation runs it in a worker for a large catalog. A message that does not parse is reported in `errors` with its key, and the other messages still compile.

## Find the broken messages of a catalog

<!-- example id="branding/translation-compile" runtime="any" -->

A build step compiles each catalog and stops when a translator broke a message.

```ts file=main.ts
import { compileCatalog } from '@webkrnl/branding';

const result = compileCatalog({
  messages: {
    greeting: 'Hi, {name}!',
    count: '{n, plural, one {# item} other {# items}}',
    broken: 'Hi, {name',
  },
});
console.log(Object.keys(result.messages).sort().join(','));
console.log(result.errors.map((error) => error.key).join(','));
```

```text output
broken,count,greeting
broken
```
