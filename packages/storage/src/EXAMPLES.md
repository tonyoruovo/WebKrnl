# Examples: `@webkrnl/storage`

Storage keeps the data of an app in collections. One coordinator writes for every tab of the origin, over IndexedDB, OPFS, Cache, Web Storage or memory, and encrypts, compresses and migrates the entries. In an app, keep the default hosts, so the coordinator runs in a shared worker. These examples run it on the main thread (`hosts: ['virtual']`) with the memory backend, so they run in every sandbox.

## Keep user preferences

<!-- example id="storage/preferences" runtime="any" -->

A settings page keeps the preferences of the user in a collection. The schema validates each value before a write and after a read. Here it is a small hand-written schema. A zod schema works the same way.

```ts file=main.ts
import { Kernel } from '@webkrnl/core';
import {
  STORAGE_ID,
  createStorage,
  type ISchemaLike,
  type IStorageControl,
} from '@webkrnl/storage';

interface Prefs {
  theme: 'light' | 'dark';
  fontSize: number;
}
const Prefs: ISchemaLike<Prefs> = {
  safeParse(value) {
    const v = value as Prefs;
    const ok = (v?.theme === 'light' || v?.theme === 'dark') && typeof v.fontSize === 'number';
    return ok ? { success: true, data: v } : { success: false, error: 'not a Prefs value' };
  },
};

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

const prefs = commands.collection({ name: 'prefs', schema: Prefs });
await prefs.set('main', { theme: 'dark', fontSize: 16 });
const stored = await prefs.get('main');
console.log('theme:', stored?.theme, 'font size:', stored?.fontSize);
console.log('missing key:', (await prefs.get('other')) === undefined);

try {
  await prefs.set('main', { theme: 'blue', fontSize: 16 } as unknown as Prefs);
} catch (error) {
  console.log('refused:', (error as Error).name);
}
await kernel.stop();
```

```text output
theme: dark font size: 16
missing key: true
refused: StorageValidationError
```
