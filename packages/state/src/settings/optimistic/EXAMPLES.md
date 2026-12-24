# Examples: optimistic updates of `@webkrnl/state`

`optimisticUpdate` changes a value at once, saves it, and puts the old value back when the save fails.

## Save on the server, and roll back on failure

<!-- example id="state/settings-rollback" runtime="any" -->

The language is a `user` setting, so it goes to the server. The first save fails: the change applies at once, then rolls back, and `set` resolves with `false`. The second save works.

```ts file=main.ts
import { Kernel } from '@webkrnl/core';
import { createSecurity } from '@webkrnl/security';
import { SETTINGS_ID, createSettings, type ISettingsControl } from '@webkrnl/state';

let online = false;
const kernel = new Kernel(
  [
    createSecurity({ crypto: false }), // Settings needs Consent: `security/consent`
    createSettings({
      handlers: {
        save: async (changes) => {
          if (!online) throw new Error('The server is offline.');
          console.log('server saved:', JSON.stringify(changes));
        },
      },
    }),
  ],
  { onError: (error) => console.log('reported:', (error as Error).message) },
);
await kernel.start();
const { commands } = kernel.unit<ISettingsControl>(SETTINGS_ID).control!;

const first = commands.set('locale', 'fr-FR');
console.log('at once:', commands.get('locale'));
console.log('saved?', await first, '- locale:', commands.get('locale'));

online = true;
console.log('saved?', await commands.set('locale', 'fr-FR'), '- locale:', commands.get('locale'));
await kernel.stop();
```

```text output
at once: fr-FR
reported: The server is offline.
saved? false - locale: null
server saved: {"locale":"fr-FR"}
saved? true - locale: fr-FR
```
