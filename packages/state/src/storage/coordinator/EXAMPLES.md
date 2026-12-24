# Examples: the coordinator of `@webkrnl/state`

The coordinator owns the backends. It runs in a shared worker, a dedicated worker or the page, takes a Web Lock for each request, and tells every tab about each change.

## Write several collections together

<!-- example id="state/storage-batch" runtime="any" -->

At checkout, the cart empties and an order appears. A batch applies both in one backend transaction, so a failure never leaves only one of them.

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

const cart = commands.collection<string[]>({ name: 'cart' });
const orders = commands.collection<{ items: string[] }>({ name: 'orders' });
await cart.set('items', ['tea', 'cups']);

await commands.batch((batch) =>
  batch.delete(cart, 'items').set(orders, 'order-1', { items: ['tea', 'cups'] }),
);
console.log('cart:', JSON.stringify(await cart.get('items')));
console.log('order:', JSON.stringify(await orders.get('order-1')));
await kernel.stop();
```

```text output
cart: undefined
order: {"items":["tea","cups"]}
```

## React to changes

<!-- example id="state/storage-changes" runtime="any" -->

A cart badge updates when the cart changes, in this tab or in another tab. `subscribe` gets each change. `remote` tells if another tab made it.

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

const cart = commands.collection<string[]>({ name: 'cart' });
const stop = cart.subscribe((change) =>
  console.log('change:', change.op, change.key ?? '(all)', 'remote:', change.remote),
);
await cart.set('items', ['tea']);
await cart.delete('items');
await cart.clear();
stop();
await kernel.stop();
```

```text output
change: set items remote: false
change: delete items remote: false
change: clear (all) remote: false
```
