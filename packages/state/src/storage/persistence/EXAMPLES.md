# Examples: the state persistence of `@webkrnl/state`

The persistence adapter saves the persisted state of the units of the kernel in IndexedDB, in `localStorage` or in memory, and loads it at the next start.

## Persist the state of units

<!-- example id="state/storage-state-persistence" runtime="any" -->

The kernel loads persisted state before any subsystem runs, so it needs an adapter that works without the coordinator. `createStatePersistence` uses IndexedDB, then `localStorage`, then memory. This example turns off the first two, so it gives the same output everywhere.

```ts file=main.ts
import { createStatePersistence } from '@webkrnl/state';

const persistence = createStatePersistence({ indexedDB: null, localStorage: null });
await persistence.save('prefs', { version: 1, data: { theme: 'dark' } });

console.log('kept in:', await persistence.ready());
console.log('loaded:', JSON.stringify(await persistence.load('prefs')));
console.log('unknown unit:', (await persistence.load('other')) === undefined);
```

```text output
kept in: memory
loaded: {"version":1,"data":{"theme":"dark"}}
unknown unit: true
```
