# Examples: the ICU messages of `@webkrnl/branding`

`parseMessage` turns an ICU message into nodes, and `formatMessage` writes them with values and the formats of a locale. `escapeHtml` makes a value safe to put in HTML.

## Format a plural and an ordinal

<!-- example id="branding/translation-icu" runtime="any" -->

An order page shows how many items a cart has, and the rank of the order in the day.

```ts file=main.ts
import { createFormatContext, escapeHtml, formatMessage, parseMessage } from '@webkrnl/branding';

const english = createFormatContext('en');
const items = parseMessage('{n, plural, one {# item} other {# items}}');
console.log(formatMessage(items, { n: 1 }, english));
console.log(formatMessage(items, { n: 3 }, english));
const rank = parseMessage('{n, selectordinal, one {#st} two {#nd} few {#rd} other {#th}}');
console.log(formatMessage(rank, { n: 22 }, english));
console.log(escapeHtml('<b>'));
```

```text output
1 item
3 items
22nd
&lt;b&gt;
```
