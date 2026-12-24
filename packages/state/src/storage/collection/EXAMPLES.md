# Examples: the collections of `@webkrnl/state`

A collection is a named group of entries with one schema. It reads, writes, filters and evicts entries, and it migrates old versions of its values.

## Change the shape of stored data

<!-- example id="state/storage-migrations" runtime="any" -->

Version 2 of an app adds tags to drafts. Old drafts migrate when they are read, and the coordinator writes them back. `migrate()` migrates the rest at once.

```ts file=main.ts
import { Kernel } from '@webkrnl/core';
import { STORAGE_ID, createStorage, type IStorageControl } from '@webkrnl/state';

const kernel = new Kernel([
  createStorage({
    domain: 'notes',
    hosts: ['virtual'],
    backends: ['memory'],
    keys: null,
    quota: false,
  }),
]);
await kernel.start();
const { commands } = kernel.unit<IStorageControl>(STORAGE_ID).control!;

// Version 1 of the app wrote these drafts.
const v1 = commands.collection<{ title: string }>({ name: 'drafts' });
await v1.set('a', { title: 'Shopping' });
await v1.set('b', { title: 'Holiday' });

// Version 2 reads them. The migration must be self-contained: it can run in a worker.
const v2 = commands.collection<{ title: string; tags: string[] }>({
  name: 'drafts',
  version: 2,
  migrations: { 2: (old) => ({ ...(old as { title: string }), tags: [] }) },
});
console.log('read and migrated:', JSON.stringify(await v2.get('a')));
console.log('migrated by migrate():', await v2.migrate());
await kernel.stop();
```

```text output
read and migrated: {"title":"Shopping","tags":[]}
migrated by migrate(): 1
```

## Filter entries where they are stored

<!-- example id="state/storage-filter-entries" runtime="any" -->

An orders page shows the open orders, 2 at a time. The `where` function runs in the coordinator, so only matching entries cross to the page.

```ts file=main.ts
import { Kernel } from '@webkrnl/core';
import { STORAGE_ID, createStorage, type IStorageControl } from '@webkrnl/state';

interface Order {
  total: number;
  open: boolean;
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

const orders = commands.collection<Order>({ name: 'orders' });
await orders.set('o1', { total: 12, open: false });
await orders.set('o2', { total: 30, open: true });
await orders.set('o3', { total: 7, open: true });
await orders.set('o4', { total: 99, open: true });

const page1 = await orders.entries({ where: (order) => order.open, limit: 2 });
const page2 = await orders.entries({ where: (order) => order.open, limit: 2, offset: 2 });
console.log('page 1:', page1.map((e) => e.key).join(', '));
console.log('page 2:', page2.map((e) => e.key).join(', '));
console.log('all orders:', await orders.count());
await kernel.stop();
```

```text output
page 1: o2, o3
page 2: o4
all orders: 4
```

## Keep only the recent entries

<!-- example id="state/storage-recent-searches" runtime="any" -->

A search box remembers the last 3 searches. With `maxEntries`, each write removes the oldest entries above the limit.

```ts file=main.ts
import { Kernel } from '@webkrnl/core';
import { STORAGE_ID, createStorage, type IStorageControl } from '@webkrnl/state';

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

const searches = commands.collection<string>({ name: 'searches', maxEntries: 3 });
for (const query of ['tea', 'green tea', 'teapot', 'cups', 'saucers']) {
  await searches.set(query, query);
}
console.log('kept:', (await searches.keys()).join(', '));
await kernel.stop();
```

```text output
kept: teapot, cups, saucers
```
