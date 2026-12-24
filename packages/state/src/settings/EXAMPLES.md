# Examples: `@webkrnl/state`

Settings keeps the preferences of the user and of the device. A change applies at once, reaches the other tabs of the site, and, for a `user` setting, goes to the server.

## Build a settings page

<!-- example id="state/settings-page" runtime="any" -->

The page shows every value, with the defaults. The user turns on the data saver and picks a font size that the app defined. A wrong value is refused, and nothing changes.

```ts file=main.ts
import { Kernel } from '@webkrnl/core';
import { createSecurity } from '@webkrnl/security';
import { SETTINGS_ID, createSettings, type ISettingsControl } from '@webkrnl/state';

const kernel = new Kernel([
  createSecurity({ crypto: false }), // Settings needs Consent: `security/consent`
  createSettings({
    definitions: {
      'editor.fontSize': { default: 14, validate: (v) => v === 12 || v === 14 || v === 16 },
    },
  }),
]);
await kernel.start();
const { commands, views } = kernel.unit<ISettingsControl>(SETTINGS_ID).control!;

console.log('before:', JSON.stringify(views.values.getSnapshot()));
await commands.update({ dataSaver: true, 'editor.fontSize': 16 });
try {
  await commands.set('editor.fontSize', 15);
} catch (error) {
  console.log('refused:', (error as Error).message);
}
console.log('after:', JSON.stringify(views.values.getSnapshot()));
await kernel.stop();
```

```text output
before: {"syncInterval":300000,"bandwidthMode":"FULL","dataSaver":false,"locale":null,"editor.fontSize":14}
refused: The value of the setting "editor.fontSize" fails its check.
after: {"syncInterval":300000,"bandwidthMode":"FULL","dataSaver":true,"locale":null,"editor.fontSize":16}
```
