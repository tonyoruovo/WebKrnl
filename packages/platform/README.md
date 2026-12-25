# @webkrnl/platform

> **Release candidate (`0.1.0-rc.2`).** Published to [GitHub Packages](https://github.com/orgs/webkrnl/packages/npm/package/platform) and [JSR](https://jsr.io/@webkrnl/platform).

The **orchestrator** of WebKrnl. `createPlatform(options)` boots a chosen set of subsystems with one call, wired together the way the design says, so an app does not repeat the wiring that each package leaves to it.

- **Always**: Device, the Queue and the Notification Center (router and fan-out wired), and the Logger.
- **On by default**: the Window transport (in a browser), Crypto, Storage, Consent, Settings, Network, Sync, Translation and the Design System. `false` turns one off; options configure it.
- **On demand**: Auth (with its handlers), Realtime (with a URL), Analytics (with an endpoint or `send`).
- **Wiring**: the kernel persistence (`<appName>-state`), Storage on the key store of Crypto (`<appName>-keys`), the appearance settings of the Design System in Settings, errors to the Logger, the route source of Page scope.
- **Your units**: `units` adds the subsystems of the app.

This is the only package with hard `dependencies` on the subsystems (ARCHITECTURE §14). Design: [ARCHITECTURE §22.2](../../docs/ARCHITECTURE.md#222-the-orchestrator-webkrnlplatform).

## Installation

```json
{
  "dependencies": {
    "@webkrnl/platform": "workspace:*"
  }
}
```

## Usage

```ts
import { createPlatform } from '@webkrnl/platform';

export const platform = createPlatform({
  appName: 'shop',
  transport: {
    hub: { hubUrl: 'https://shop.example/__platform/hub.html' }, // a site on subdomains
  },
  branding: {
    translation: { supportedLocales: ['en', 'fr'], url: '/i18n/{locale}/{namespace}.json' },
  },
  security: {
    auth: { handlers, protectedOrigins: ['https://api.shop.example'] },
  },
  diagnostics: { analytics: { endpoint: '/t/batch', sampleRate: 0.25 } },
  units: [cart],
});

await platform.start();
platform.unit('state/settings')?.commands.set('dataSaver', true); // typed: ISettingsControl
platform.unit('branding/translation')?.commands.t('cart.items', { count: 3 });
platform.controls.cart?.commands.add(item); // typed: `cart` is a unit of the options
```

### Controls, load and switch-off

`platform.controls` has one property for each subsystem of the catalogue and each unit of `units`. The value is `undefined` while the subsystem does not run, or when the options turn it off. `assertControlInterface` (re-exported from `@webkrnl/core`) removes `undefined`, and throws `ValidationError` when the subsystem does not run:

```ts
import { assertControlInterface } from '@webkrnl/platform';

const sync = platform.controls['state/sync']; // ISyncControl | undefined
assertControlInterface(sync);
await sync.commands.syncNow();
```

`platform.load(unit)` and `platform.unload(id)` add and remove a unit of the app after the start (ARCHITECTURE §24.2). The option `kernel.disabled` lists the units that must not start, and `platform.kernel.unit(id).disable()` and `enable()` switch a unit at run time (§24.1).

**The platform does not remember what the application switched off.** The application keeps its own record of the units that it switched off, switched on or suspended, and gives the list again in `kernel.disabled` at each start:

```ts
const platform = createPlatform({ appName: 'shop', kernel: { disabled: loadChoices().off } });
```

With Vue, give it to the adapter: `app.use(createWebKrnl(platform, { router }))` (`@webkrnl/vue`).

## Behaviour

| Situation                                    | Result                                                                                                                                             |
| -------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `createPlatform`                             | Builds the kernel; nothing starts                                                                                                                  |
| `start()`                                    | Starts every subsystem (centralized first, then the others in dependency order). A second call returns the same promise. `ready` resolves after it |
| `stop()`                                     | Featurized subsystems first, then (after the Queue delivered what it was delivering) the centralized ones                                          |
| `unit(id)`                                   | The control interface while the unit runs; `undefined` before, after, or for an id that is not registered                                          |
| `controls`                                   | One property for each known subsystem, and for each loaded unit while it is loaded                                                                 |
| `load(unit)`, `unload(id)`                   | `kernel.load` and `kernel.unload`, and the id of a loaded unit must not be the id of a subsystem of the catalogue                                  |
| A unit of the app with the id of a subsystem | `RangeError`                                                                                                                                       |
| An error without a caller                    | `console.error`, and an `ERROR` entry in the Logger, unless `onError` is given                                                                     |
| No `location` (Node)                         | No Window transport unless `transport.hub` gives an `origin`                                                                                       |
| No IndexedDB (Node)                          | Storage does not encrypt: Crypto keeps its keys in memory, and Storage cannot share them                                                           |

## Options

The options of the catalogue are in five keys, one for each subsystem. In each key, the options of a feature have the name of the feature: `state.storage`, `security.auth`, `branding.translation`. For an optional feature, `true` or its options turns it on, and `false` turns it off. `features` adds more features from the application to the subsystem.

| Option                   | Default                                                                  | Purpose                                                                                                                                                              |
| ------------------------ | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `appName`                | `'app'`                                                                  | Names the databases: `<appName>-state`, `<appName>-data`, `<appName>-keys`.                                                                                          |
| `state`                  | Device, and Settings, Storage and Sync on                                | `{ device, settings, storage, sync, features }`. Device is always on.                                                                                                |
| `security`               | Crypto and Consent on, Auth off                                          | `{ auth, crypto, consent, features }`. The options of Auth (with the handlers) turn it on.                                                                           |
| `transport`              | the Queue, the Notification Center, the hub and Network on, Realtime off | `{ queue, notification, hub, realtime, network, features }`. The options of Realtime (with the URL) turn it on.                                                      |
| `diagnostics`            | the Logger on, Analytics off                                             | `{ logger, analytics, features }`. The options of Analytics (with an endpoint or a send function) turn it on.                                                        |
| `branding`               | the Design System and Translation on                                     | `{ designSystem, translation, features }`.                                                                                                                           |
| `units`                  | none                                                                     | The subsystems of the app.                                                                                                                                           |
| `persistence`            | `createStatePersistence`                                                 | The kernel persistence, or `false`.                                                                                                                                  |
| `routes`                 | the browser route source                                                 | The route source of Page scope, or `null`.                                                                                                                           |
| `onError(error, unitId)` | console and Logger                                                       | Errors without a caller.                                                                                                                                             |
| `kernel`                 | none                                                                     | `disabled`: the units that must not start. For tests: `ids`, `now`, `random`, `schedule`, `processors`. Every unit reads `ids`, `now` and `random` from the context. |

## Testing

```bash
pnpm exec vitest run --project node packages/platform
```
