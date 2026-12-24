# Examples: the indexes of `@webkrnl/state`

A collection can declare indexes on fields of its values. Storage keeps the index entries next to the data, so a lookup does not read every entry.

## Find entries by an index

<!-- example id="state/storage-indexes" runtime="any" -->

An orders page shows the open orders, and a gift view shows the orders with the tag `gift`. Indexes find them without reading every order. An index function returns one value, or an array for several.

```ts file=main.ts
import { Kernel } from '@webkrnl/core';
import { STORAGE_ID, createStorage, type IStorageControl } from '@webkrnl/state';

interface Order {
  status: 'open' | 'paid';
  tags: string[];
}

const kernel = new Kernel([
  createStorage({
    domain: 'shop',
    hosts: ['virtual'],
    backends: ['memory'],
    keys: null,
    quota: false,
  }),
]);
await kernel.start();
const { commands } = kernel.unit<IStorageControl>(STORAGE_ID).control!;

const orders = commands.collection<Order>({
  name: 'orders',
  indexes: { status: (order) => order.status, tag: (order) => order.tags },
});
await orders.set('o1', { status: 'open', tags: ['gift'] });
await orders.set('o2', { status: 'paid', tags: ['gift', 'rush'] });
await orders.set('o3', { status: 'open', tags: [] });

console.log('open:', (await orders.lookup('status', 'open')).map((e) => e.key).join(', '));
console.log('gift:', (await orders.lookup('tag', 'gift')).map((e) => e.key).join(', '));

await orders.set('o1', { status: 'paid', tags: ['gift'] }); // the index follows the new value
console.log('open now:', (await orders.lookup('status', 'open')).map((e) => e.key).join(', '));
await kernel.stop();
```

```text output
open: o1, o3
gift: o1, o2
open now: o3
```
