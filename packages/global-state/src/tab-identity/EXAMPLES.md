# Examples: the tab identity of `@webkrnl/global-state`

`resolveTabIdentity` gives each tab an id that survives a reload. A duplicated tab gets a new id.

## Give each tab a stable id

<!-- example id="global-state/tab-identity" runtime="any" -->

A draft editor keys each draft by tab, so two tabs do not overwrite each other. The id survives a reload. A duplicated tab copies the stored id, so it asks the open tabs and gets a new id when the old one is taken.

```ts file=main.ts
import { resolveTabIdentity, type TTabIdStorage } from '@webkrnl/global-state';

// sessionStorage of the first tab. A duplicated tab starts with a copy of it.
const values = new Map<string, string>();
const storage: TTabIdStorage = {
  getItem: (key) => values.get(key) ?? null,
  setItem: (key, value) => void values.set(key, value),
};
let n = 0;
const ids = () => `tab_${++n}`;

const first = await resolveTabIdentity({ storage, ids });
console.log('first tab:', first.id);

const reloaded = await resolveTabIdentity({ storage, ids, channel: () => null });
console.log('after a reload:', reloaded.id);
reloaded.close();

const copy = new Map(values); // the user duplicates the tab
const duplicate = await resolveTabIdentity({
  storage: { getItem: (k) => copy.get(k) ?? null, setItem: (k, v) => void copy.set(k, v) },
  ids,
  probeTimeoutMs: 1_000, // the probe ends at the first answer, or after 1 s
});
console.log('duplicated tab:', duplicate.id);

first.close();
duplicate.close();
```

```text output
first tab: tab_1
after a reload: tab_1
duplicated tab: tab_2
```
