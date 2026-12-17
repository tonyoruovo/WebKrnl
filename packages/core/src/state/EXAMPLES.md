# Examples: `@webkrnl/core`, the state module

Views (the stores that every UI adapter reads), a bounded ring buffer, and state that the kernel keeps across reloads.

## Render a view in any framework

<!-- example id="core/views" runtime="any" -->

A view is an external store: `getSnapshot` and `subscribe`. Listeners run one time for each task, after all changes of that task. `deriveView` computes a value from another view.

```ts file=main.ts
import { createStore, deriveView } from '@webkrnl/core';

const cart = createStore({ items: [{ name: 'Tea', price: 4 }] });
const total = deriveView(cart.view, (snapshot) =>
  snapshot.items.reduce((sum, item) => sum + item.price, 0),
);

total.subscribe(() => console.log('render total:', total.getSnapshot()));

// Two changes in one task cause one render.
cart.set({ items: [...cart.view.getSnapshot().items, { name: 'Cake', price: 6 }] });
cart.set({ items: [...cart.view.getSnapshot().items, { name: 'Milk', price: 2 }] });
await Promise.resolve();

console.log('snapshots are frozen:', Object.isFrozen(cart.view.getSnapshot()));
```

```text output
render total: 12
snapshots are frozen: true
```

## Keep a bounded history and drop repeats

<!-- example id="core/ring-and-dedupe" runtime="any" -->

A notification panel shows the last three messages, and a message that arrives two times shows one time only.

```ts file=main.ts
import { createDeduplicator, createRingBuffer } from '@webkrnl/core';

const recent = createRingBuffer<string>(3);
const dedupe = createDeduplicator(1000);

const arrivals = [
  { id: 'm1', text: 'Build started' },
  { id: 'm2', text: 'Tests passed' },
  { id: 'm2', text: 'Tests passed' }, // the same message, from a second channel
  { id: 'm3', text: 'Deployed to staging' },
  { id: 'm4', text: 'Deployed to production' },
];

for (const message of arrivals) {
  if (dedupe.seen(message.id)) continue;
  recent.push(message.text);
}

console.log(JSON.stringify(recent.view.getSnapshot()));
console.log('dropped from the panel:', recent.dropped);
```

```text output
["Tests passed","Deployed to staging","Deployed to production"]
dropped from the panel: 1
```

## Keep state across reloads

<!-- example id="core/persisted-state" runtime="any" -->

The kernel saves the persisted keys of each unit at teardown and loads them at the next start. This example uses a `Map` in place of `localStorage`. Only the `draft` key is persisted. The `typing` key stays private.

```ts file=main.ts
import {
  Kernel,
  defineSubsystem,
  type IPersistedState,
  type IStatePersistence,
} from '@webkrnl/core';

const disk = new Map<string, IPersistedState<object>>();
const persistence: IStatePersistence = {
  load: (unitId) => disk.get(unitId),
  save: (unitId, state) => void disk.set(unitId, state),
};

const editor = defineSubsystem({
  id: 'editor',
  scope: 'tab',
  kind: 'featurized',
  state: {
    initial: { draft: '', typing: false },
    policy: { draft: { readable: true, persisted: true } },
  },
  control: (ctx) => ({
    commands: { type: (text: string) => ctx.state.update((s) => void (s.draft = text)) },
    views: { state: ctx.state.readable },
  }),
});
type EditorControl = ReturnType<typeof editor.control>;

const first = new Kernel([editor], { persistence });
await first.start();
first.unit<EditorControl>('editor').control!.commands.type('Hello');
await first.stop(); // the page unloads
console.log('saved:', JSON.stringify(disk.get('editor')));

const second = new Kernel([editor], { persistence });
await second.start(); // the page loads again
console.log(
  'restored:',
  second.unit<EditorControl>('editor').control!.views.state.getSnapshot().draft,
);
await second.stop();
```

```text output
saved: {"version":1,"data":{"draft":"Hello"}}
restored: Hello
```
