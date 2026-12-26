# @webkrnl/state

> **Release candidate (`0.1.0-rc.2`).** Not published yet. It ships with the next release, and it replaces `@webkrnl/global-state`, `@webkrnl/settings`, `@webkrnl/storage` and `@webkrnl/sync`.

The **State group** of WebKrnl: one unit, `state`, with four members (ARCHITECTURE §26.3). Each member is a subsystem with its own scope and its own packets, and the kernel addresses it by its full id. Device is centralized, so the group is centralized: it starts first, and it cannot be disabled or unloaded. The other members can be disabled one by one.

| Member   | Full id          | Scope  | Kind        | What it does                                                                                   |
| -------- | ---------------- | ------ | ----------- | ---------------------------------------------------------------------------------------------- |
| Device   | `state/device`   | Tab    | centralized | The environment (online, visible), the tab identity, the platform status (it was Global State) |
| Settings | `state/settings` | Window | featurized  | The preferences of the user and of the device, shared by every tab of the site                 |
| Storage  | `state/storage`  | Tab    | featurized  | Collections over IndexedDB, OPFS, Cache, Web Storage and memory                                |
| Sync     | `state/sync`     | Tab    | featurized  | The outbox of the changes of the user, sent when the device is online                          |

Design: [ARCHITECTURE §26.3](../../docs/ARCHITECTURE.md#263-the-groups-cc-19).

## Installation

```json
{
  "dependencies": {
    "@webkrnl/core": "0.1.0-rc.2",
    "@webkrnl/state": "0.1.0-rc.2"
  }
}
```

| Dependency           | Why                                                     |
| -------------------- | ------------------------------------------------------- |
| `@webkrnl/core`      | The kernel (peer)                                       |
| `@webkrnl/security`  | The keys of the encrypted collections of Storage (peer) |
| `@webkrnl/transport` | The transport of Sync (peer)                            |

## Usage

`@webkrnl/platform` builds the group with its option `state` (`{ device, settings, storage, sync }`). Without the platform:

```ts
import { Kernel } from '@webkrnl/core';
import { createState } from '@webkrnl/state';

const kernel = new Kernel([createState({ sync: false })]);
await kernel.start();
kernel.controls['state/device']?.views.state.getSnapshot().online;
await kernel.unit('state/settings').disable(); // a featurized member can be switched off
```

| Option     | Default      | Purpose                                                    |
| ---------- | ------------ | ---------------------------------------------------------- |
| `device`   | the defaults | The options of Device. Device is always in the group.      |
| `settings` | the defaults | The options of Settings, or `false` to leave it out.       |
| `storage`  | the defaults | The options of Storage, or `false` to leave it out.        |
| `sync`     | the defaults | The options of Sync, or `false` to leave it out.           |
| `features` | none         | More members from the application (subsystem definitions). |

Another subsystem that needs a member names its full id: `requires: [{ target: 'state/device', kind: 'optional' }]`.

The sections below are the documents of each member.

## Device (`state/device`)

The **Device** member (it was Global State): the view that the platform has of itself. It is a centralized subsystem (id `state/device`, Tab scope) that:

- **derives the platform status** from every unit's lifecycle and from pending work: `INITIALIZING`, `IDLE`, `BUSY`, `DEGRADED`, then `STOPPED` after shutdown;
- **decides admission**: `CRITICAL` work is always accepted, nothing else while `BUSY`, no `LOW` work while `DEGRADED`;
- **tracks pending work**, so the user can always see what is in progress (the Queue registers every packet in flight);
- **observes the environment**: online and page visibility. Its `online` field is the source for the platform: Network copies it, and an application reads it here (CC-09 item 1.4);
- **checks that a server answers**, with the reachability probe feature: `online` is `false` while the server does not answer, also when the browser still has a connection (CC-15);
- **identifies the tab**, with an id that survives reloads and is unique for duplicated tabs;
- **counts the tabs** of this origin that have the platform open and shown (`tabs`).

Design: [ARCHITECTURE §10.1](../../docs/ARCHITECTURE.md#101-how-the-three-centralized-subsystems-fit-together-m3), the reachability probe in [§10.1.1](../../docs/ARCHITECTURE.md#1011-the-reachability-probe-cc-15), the tab count in [§21.5](../../docs/ARCHITECTURE.md#215-the-tab-count-global-state), and the amended [Device proposal](../../old-docs/proposals/global_PROPOSAL.md).

### Usage

Register it with the kernel, usually first:

```ts
import { Kernel } from '@webkrnl/core';
import { createDevice } from '@webkrnl/state';

const kernel = new Kernel([createDevice(), ...subsystems]);
await kernel.start();
```

Read the status, pending work and environment from its view:

```ts
import type { IDeviceControl } from '@webkrnl/state';

const state = kernel.unit<IDeviceControl>('state/device').control!.views.state;
state.subscribe(() => {
  const { status, pending, online } = state.getSnapshot();
  statusBar.textContent = `${status}, ${pending?.length ?? 0} pending${online ? '' : ', offline'}`;
});
```

Ask for admission, or track work the Queue does not see:

```ts
const { commands } = kernel.unit<IDeviceControl>('state/device').control!;

if (
  commands.beginWork({ id: 'import', subsystemId: 'sync', importance: 'MEDIUM', label: 'Import' })
) {
  try {
    await importEverything();
  } finally {
    commands.endWork('import');
  }
}
```

From another subsystem, declare it as an optional dependency:

```ts
requires: [{ target: 'state/device', kind: 'optional' }],
init: (ctx) => {
  const globalState = ctx.dependency<GlobalStateControl>('state/device');
  if (globalState && !globalState.commands.canAccept('LOW')) deferBackgroundWork();
},
```

### How the status is derived

| Condition (first match wins)                                           | Status         |
| ---------------------------------------------------------------------- | -------------- |
| a unit is initializing, or not started yet                             | `INITIALIZING` |
| a unit is `FAILED` or `DEGRADED`, or waits for a missing dependency    | `DEGRADED`     |
| a unit is `BUSY`, or pending work exceeds `busyThreshold` (default 50) | `BUSY`         |
| otherwise                                                              | `IDLE`         |

Device leaves itself out of the count. On shutdown its status becomes `STOPPED`, and nothing is admitted.

### Reachability probe

`navigator.onLine` reports only a network connection. It does not see a captive portal, a VPN problem, or a network without internet. The reachability probe requests a URL that you give, and Device shows `online: false` while the server does not answer.

```ts
import { createDevice, createReachabilityProbe } from '@webkrnl/state';

const kernel = new Kernel([
  createDevice({
    features: [createReachabilityProbe({ url: 'https://api.example.com/health' })],
  }),
  ...subsystems,
]);
```

- **The URL.** Use the health endpoint of your server. Any answer counts as reached: a 2xx, 3xx, 4xx or 5xx status, also without CORS headers. The probe refuses `localhost`, a name that ends in `.localhost`, a loopback address and `0.0.0.0` (`ProbeUrlError`). A page served with `https:` cannot use an `http:` URL. `isProbeUrl(value)` checks a value first.
- **The request.** A `no-cors` GET without cookies, referrer or cache. A failure of the network, of DNS or of TLS, a connection that closes before an answer, and a timeout (`timeoutMs`, 10 s) count as not reached. The request follows redirects, so a redirect to a server that is down counts as not reached. `pnpm check:reachability` checks this behavior in each browser engine.
- **The interval** depends on Settings: 30 s with `bandwidthMode: 'FULL'`, 2 min with `CONSERVATIVE`, 5 min with `MINIMAL` or the data saver. Without Settings, 30 s. Change the values with `intervalMs`. After each failure the wait doubles, up to 8 times the interval. Each wait varies by up to 10 %, so many clients do not check at the same time.
- **Pauses.** The probe pauses while the browser is offline or the page is hidden. It checks at once when the browser is online again, and when the page is shown and the wait has passed.
- **The result.** `state.reachable` of Device is `true`, `false`, or `null` (no probe, or no result yet). `state.online` is `false` while `reachable` is `false`. When the probe stops or is switched off, `reachable` becomes `null`. The probe has its own state (`state/device/reachability`: `reachable`, `checkedAt`, `failures`, `mode`, `nextCheckAt`) and a command `check()`.
- **Other code** can set the result with the command `setReachable(true | false | null)` of Device, for example after a request to your server fails.

| Option        | Default                                                  | Purpose                                                  |
| ------------- | -------------------------------------------------------- | -------------------------------------------------------- |
| `url`         | (required)                                               | The URL to request. Not local.                           |
| `intervalMs`  | `{ FULL: 30000, CONSERVATIVE: 120000, MINIMAL: 300000 }` | The time between two checks, for each bandwidth mode.    |
| `timeoutMs`   | `10000`                                                  | The time to wait for an answer.                          |
| `fetch`       | `globalThis.fetch`                                       | Replaces `fetch`, for tests.                             |
| `environment` | `createBrowserEnvironment()`                             | Where the probe reads the connection and the visibility. |

### Tab identity

The tab id is kept in `sessionStorage`, so a reload keeps it. A duplicated tab copies `sessionStorage`, so the stored id can belong to another tab. Each tab holds the Web Lock `platform:tab-id:<id>` while its page is shown. When the lock of the stored id is free, Device keeps the id at once. When the lock is held, or without Web Locks, it asks the other tabs over a `BroadcastChannel` whether the id is taken, and mints a new id if a live tab answers. `resolveTabIdentity()` is exported for use on its own.

### Tab count

`tabs` is the number of tabs of this origin with the platform open and shown, this tab included. Each tab holds the Web Lock `platform:tab:<tabId>` while its page is shown, and the count is the number of these locks (`navigator.locks.query()`). The browser releases the lock of a tab that closes or crashes, so a dead tab is never counted for long.

| Situation                                            | Result                                                                                                             |
| ---------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------ |
| A tab opens or closes                                | It tells the others on a `BroadcastChannel`; they count again at once                                              |
| A page goes into the back-forward cache (`pagehide`) | It releases its lock: it does not count. `pageshow` takes it again                                                 |
| A tab crashes                                        | Its lock goes; the other tabs see it at the next count (every `intervalMs`, 30 s, and when a page becomes visible) |
| No Web Locks                                         | The tabs count each other with `hello`, `here` and `bye` messages. A crashed tab stays counted until a reload      |
| No Web Locks and no `BroadcastChannel`               | `1`                                                                                                                |
| Tabs on other subdomains                             | Not counted: locks and channels belong to one origin                                                               |

`createTabCounter(tabId)` is exported for use on its own.

### Options

| Option          | Default                        | Purpose                                                                                                     |
| --------------- | ------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| `busyThreshold` | `50`                           | Pending work above which the platform is `BUSY`.                                                            |
| `environment`   | `createBrowserEnvironment()`   | Where `online` and `visible` come from.                                                                     |
| `tabIdentity`   | browser defaults               | Storage, channel, probe timeout, locks and page events; `false` turns tab identity off (the id is `'tab'`). |
| `now`           | the kernel clock (`ctx.now()`) | Clock for `startedAt`. Deprecated: give `now` to the kernel (CC-09).                                        |
| `tabCount`      | browser defaults               | Locks, channel, page events and `intervalMs` of the tab count; `false` turns it off (`tabs` stays 1).       |
| `features`      | none                           | Extra features, for example `createReachabilityProbe` (ARCHITECTURE §24.5).                                 |

### Testing

```ts
import { createTestPlatform } from '@webkrnl/core/testing';
import { createDevice, createStaticEnvironment } from '@webkrnl/state';

const environment = createStaticEnvironment();
const platform = createTestPlatform([
  createDevice({ environment, tabIdentity: false }),
  mySubsystem,
]);
await platform.start();
environment.set({ online: false }); // simulate going offline
```

From the repository root:

```bash
pnpm exec vitest run --project node packages/state
```

## Settings (`state/settings`)

The **Settings** subsystem (id `settings`, featurized, Window scope, requires Consent). It keeps the preferences of the user and of the device, and is the state behind a settings page.

- **Definitions**: each setting has a default, an optional check, and a kind: `device` (the default) or `user`. Built in: `syncInterval`, `bandwidthMode`, `dataSaver` and `locale`. The app adds its own.
- **Live**: a change applies at once. No reload.
- **Persisted**: the values are kept through the kernel's persistence, and saved after each change.
- **Shared by every tab of the site** (Window scope, with the Window transport of `@webkrnl/transport`): a change reaches the other tabs, and a new tab asks the open ones (`settings:sync`). For each key, the newer change wins.
- **On the server (optional)**: with `handlers.save`, user settings go to the server, and a failed save rolls the change back in every tab. With `handlers.load`, the user settings of the server apply when a user signs in.
- **Analytics opt-out**: `enableAnalytics` and `disableAnalytics` change the `analytics` grant of Consent. Opting out never stops essential work.
- **`optimisticUpdate(apply, commit, rollback)`**: the primitive that Settings uses for saves, exported for the app.

Design: [ARCHITECTURE §21.1](../../docs/ARCHITECTURE.md#211-settings) and the [Settings proposal](../../old-docs/proposals/settings_PROPOSAL.md).

### Entry points

| Import           | Contents                                                                                                                                                      |
| ---------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `@webkrnl/state` | `createSettings`, `BUILT_IN_SETTINGS`, `optimisticUpdate`, `mergeSettingRecords`, `SETTINGS_ID`, `SETTINGS_CHANGED`, `SETTINGS_SYNC`, `SETTINGS_STATE`, types |

### Usage

```ts
import { createConsent } from '@webkrnl/security';
import { createSettings } from '@webkrnl/state';

const kernel = new Kernel(
  [
    ...centralized,
    createWindowTransport({ hubUrl }),
    createAuth({ handlers }),
    createConsent(),
    createSettings({
      definitions: {
        'editor.fontSize': { default: 14, validate: (v) => v === 12 || v === 14 || v === 16 },
        'mail.digest': { default: true, kind: 'user' },
      },
      handlers: {
        load: async () => (await network.commands.get('/api/me/settings')).data,
        save: async (changes) => void (await network.commands.patch('/api/me/settings', changes)),
      },
    }),
  ],
  { router: queue.router, persistence },
);
```

A settings page:

```ts
import type { ISettingsControl } from '@webkrnl/state';

const { commands, views } = kernel.unit<ISettingsControl>('settings').control!;

views.values.subscribe(() => render(views.values.getSnapshot()));
dataSaver.onchange = () => void commands.set('dataSaver', dataSaver.checked);
save.onclick = async () => {
  const saved = await commands.update({ 'mail.digest': digest.checked, locale: language.value });
  if (!saved) toast('Not saved. Try again.');
};
analytics.onchange = () =>
  analytics.checked ? commands.enableAnalytics() : commands.disableAnalytics();
```

From another subsystem, declare `{ target: 'settings', kind: 'optional' }` and follow a value:

```ts
init: (ctx) =>
  ctx.watch<SettingsControl>('settings', (settings) => {
    if (settings) applyMode(settings.commands.get('bandwidthMode'));
  }),
```

### Behaviour

| Situation                                                                    | Result                                                                                                                                                |
| ---------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `set` / `update` with a valid value                                          | The value applies at once, `views.values` changes, the other tabs get it                                                                              |
| An unknown key, or a value that fails the check                              | `RangeError`; nothing changes                                                                                                                         |
| The same value again                                                         | No change, no broadcast, no save                                                                                                                      |
| A change of `user` settings, with `handlers.save`, while a user is signed in | Saved on the server. The promise resolves with `true`                                                                                                 |
| The save fails                                                               | The change rolls back in every tab, `lastError` is set, the error goes to `onError`, the promise resolves with `false`                                |
| A change of `device` settings, or nobody signed in (with Auth)               | Not saved on the server                                                                                                                               |
| A user signs in (with Auth and `handlers.load`)                              | The `user` settings of the server apply. Other keys, and values that fail the check, are ignored                                                      |
| Sign-out, or another user signs in (ARCHITECTURE §5.1)                       | The `user` settings return to their defaults, and that is persisted at once. The `device` settings stay. A load that the sign-out overtook is dropped |
| A change in another tab                                                      | Merged: for each key, the newer change wins                                                                                                           |
| This tab starts                                                              | Asks the open tabs (`settings:sync`), and merges their answers                                                                                        |
| A reload, or a crash                                                         | The values come back from the kernel's persistence                                                                                                    |

### Options

| Option        | Default                        | Purpose                                                         |
| ------------- | ------------------------------ | --------------------------------------------------------------- |
| `definitions` | none                           | More settings, and changes to the built-in ones (same key).     |
| `handlers`    | none                           | `load()` and `save(changes)` for the user settings on a server. |
| `now`         | the kernel clock (`ctx.now()`) | The clock. Deprecated: give `now` to the kernel (CC-09).        |

The built-in settings:

| Key             | Kind   | Default  | Values                                       |
| --------------- | ------ | -------- | -------------------------------------------- |
| `syncInterval`  | device | `300000` | An integer of at least 1000 (ms)             |
| `bandwidthMode` | device | `'FULL'` | `'FULL'`, `'CONSERVATIVE'`, `'MINIMAL'`      |
| `dataSaver`     | device | `false`  | A boolean                                    |
| `locale`        | user   | `null`   | A BCP 47 tag, or `null` (the device decides) |

### Testing

```bash
pnpm exec vitest run --project node packages/state
```

## Storage (`state/storage`)

The **Storage** subsystem (id `storage`, featurized, Tab scope, no required dependency). It keeps the data of an app in **collections**, and one **coordinator** writes for every tab of the origin:

- **Backends**: IndexedDB, then OPFS, then the Cache API in a worker. On the main thread, also `localStorage`, `sessionStorage` and memory. The coordinator uses the first backend that works.
- **Pipeline**: serialize, gzip, encrypt (AES-GCM) and an HMAC tag on a write. On a read, the reverse, then migration with write-back. Encryption uses the keys of [`@webkrnl/security`](../security/README.md).
- **Validation**: each collection can have a schema (zod, or anything with `safeParse`). The caller's realm validates before a write and after a read, so the full schema always applies.
- **Collections**: canonical keys (`<domain>:<platform>:<platformVersion>:<module>:<key>`), time to live, eviction weight, a maximum number of entries, query indexes, and filters that run where the data is.
- **Batches**: writes and deletes on several collections in one backend transaction.
- **Events**: changes reach every tab (`BroadcastChannel`). A quota monitor warns and evicts. Corrupt entries are reported.
- **Safety**: a key check confirms that Storage and Crypto use the same keys. A Web Lock keeps one order of writes when more than one coordinator runs.

The coordinator runs in a **shared worker**, then on the main thread (failover). Functions of a collection (migrations, serializers, filters) cross to the worker as **portable functions**. Design: [ARCHITECTURE §18.2](../../docs/ARCHITECTURE.md#182-storage) and the amended [Storage proposal](../../old-docs/proposals/storage_PROPOSAL.md).

### Entry points

| Import                          | Contents                                                                                                                               |
| ------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| `@webkrnl/state`                | `createStorage`, `Collection`, `Batch`, `createCoordinator`, `encode`/`decode`, `createStatePersistence`, the backends, canonical keys |
| `@webkrnl/state/storage-worker` | The worker entry. It serves the coordinator. You do not import it yourself.                                                            |

### Usage

```ts
import { createCrypto } from '@webkrnl/security';
import { createStatePersistence, createStorage, type IStorageControl } from '@webkrnl/state';
import { z } from 'zod';

const kernel = new Kernel([...centralized, createCrypto(), createStorage({ domain: 'shop' })], {
  router: queue.router,
  persistence: createStatePersistence(),
});
await kernel.start();

const { commands } = kernel.unit<IStorageControl>('storage').control!;
const cart = commands.collection({
  name: 'cart',
  schema: z.array(z.string()),
  ttl: 7 * 86_400_000,
});
await cart.set('items', ['tea']);
await cart.get('items'); // ['tea']
cart.subscribe((change) => renderBadge()); // changes from every tab

const vault = commands.collection({ name: 'vault', schema: z.string(), encrypt: true });
const orders = commands.collection({
  name: 'orders',
  schema: Order,
  indexes: { status: (o) => o.status },
});
await orders.lookup('status', 'open'); // reads only the open orders
await commands.batch((batch) => batch.delete(cart, 'items').set(orders, id, order));
```

From another subsystem, declare `{ target: 'storage', kind: 'optional' }` in `requires` and use `ctx.watch<IStorageControl>('storage', ...)`. The Queue and the Logger do this to keep their dead letters and log entries.

#### Collection options

| Option                     | Default    | Purpose                                                                                            |
| -------------------------- | ---------- | -------------------------------------------------------------------------------------------------- |
| `name`                     | (required) | The module segment of the keys. Letters, digits, `_`, `.` and `-`.                                 |
| `schema`                   | none       | Validates each value before a write and after a read.                                              |
| `version`                  | `1`        | The schema version of new entries.                                                                 |
| `migrations`               | none       | `{ 2: (v1) => v2, ... }`. They must be self-contained functions.                                   |
| `ttl`                      | no expiry  | The time to live of each entry, in milliseconds.                                                   |
| `weight`                   | `1`        | A higher weight is evicted later.                                                                  |
| `encrypt`                  | `false`    | AES-GCM and an HMAC tag, with the keys of `@webkrnl/security`.                                     |
| `compress`                 | `false`    | gzip, for large text values.                                                                       |
| `maxEntries`               | no limit   | A write deletes the oldest entries above the limit.                                                |
| `serialize`, `deserialize` | JSON       | Custom text form. They must be self-contained functions.                                           |
| `indexes`                  | none       | `{ name: (value) => value or values }`. `lookup(name, value)` uses them. Self-contained functions. |

#### Collection methods

`get`, `set`, `delete`, `has`, `entries({ where, limit, offset })`, `lookup(index, value, { where, limit, offset })`, `keys`, `count`, `clear`, `migrate`, `reindex` and `subscribe`.

Indexes support equality only. In an encrypted collection, an index stores an HMAC of each value, never the value. After a change to the index functions, call `reindex()`.

### Recommended flow

1. **Give `createStorage` the same key source as `createCrypto`.** Storage checks it (`state.keyCheck`) and refuses encrypted writes on a mismatch, so `crypto.forget()` always erases the encrypted data.
2. **Encrypt every collection with data about the user** (`encrypt: true`): sessions, drafts, messages, cached private responses. Encryption adds an integrity tag, so a changed entry is detected and reported.
3. **Use `compress: true` for large text values** only. Small values get larger.
4. **Give each collection a schema and a version.** Migrations run in the coordinator, so the data on disk always matches the newest app.
5. **Index encrypted collections with care.** An index of an encrypted collection stores an HMAC of each value, not the value, so a lookup still works and the value stays private.
6. **On sign-out, clear the collections of the user.** For an account deletion, `crypto.forget()` makes all encrypted data unreadable at once, also copies in backups.

### Behaviour

| Situation                                                          | Result                                                                                                                           |
| ------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------- |
| A value fails the schema on `set`                                  | `StorageValidationError`. Nothing is written.                                                                                    |
| A stored value fails the schema on `get`                           | `undefined`, a `storage:corrupt` broadcast, and an error report                                                                  |
| A wrong HMAC tag, or an entry that does not decode                 | The entry is deleted. `undefined`, `storage:corrupt` and an error report.                                                        |
| An entry has an older schema version                               | The read migrates it and writes it back. `migrate()` migrates the whole collection.                                              |
| The shared worker dies during a write                              | The runner runs the write again on the main thread. Both use the same database, so no data is lost.                              |
| A worker has no persistent backend, or a strict CSP                | The worker refuses, and the coordinator runs on the main thread                                                                  |
| WebKit: a shared worker cannot store a `CryptoKey`                 | The worker refuses, and the coordinator runs on the main thread                                                                  |
| No persistent backend at all (some private windows)                | Memory. `state.persistent` is `false`.                                                                                           |
| Crypto rotates or forgets keys (`crypto:keys-changed`)             | The coordinator opens the key store again, and the key check runs again                                                          |
| Storage and Crypto use different keys                              | `state.keyCheck` is `mismatch`, a `KeyMismatchError` is reported, and encrypted writes are refused. Reads still work.            |
| More than one coordinator runs (WebKit, or a tab after a failover) | Each request runs in a Web Lock of the database, so the writes of all tabs keep one order                                        |
| An index entry points to an expired or deleted entry               | The lookup leaves it out and deletes it                                                                                          |
| Use reaches the warning level (80 %)                               | `storage:quota` with `level: 'warning'`                                                                                          |
| No Web Locks API (outside the supported browsers, §1.1)            | Requests run without the lock; with more than one coordinator, the writes of two tabs can interleave (`status.locks` is `false`) |
| Use reaches the critical level (95 %)                              | Eviction (expired entries, then the lowest weight), then `storage:quota` with `level: 'critical'`                                |

### Options

| Option            | Default                          | Purpose                                                                                              |
| ----------------- | -------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `domain`          | `location.hostname`, or `app`    | The first segment of every key.                                                                      |
| `platform`        | `browser`                        | The platform segment.                                                                                |
| `platformVersion` | `1`                              | Increase it to start with a new namespace.                                                           |
| `hosts`           | `['shared', 'virtual']`          | The hosts of the coordinator, in order.                                                              |
| `backends`        | depends on the host              | The backend chain.                                                                                   |
| `database`        | `__platform_storage`             | The IndexedDB database, the OPFS folder and the cache.                                               |
| `keys`            | `{ source: { kind: 'device' } }` | The key store of `@webkrnl/security`, or `null` for no encryption. Use the source of `createCrypto`. |
| `quota`           | every 60 s, 0.8 and 0.95         | `{ intervalMs, warning, critical }`, or `false`.                                                     |

### Events

| Event             | Payload          | When                                          |
| ----------------- | ---------------- | --------------------------------------------- |
| `storage:changed` | `IStorageChange` | After each change, in this tab or another tab |
| `storage:quota`   | `IQuotaAlert`    | At the warning and the critical level         |
| `storage:corrupt` | `ICorruptEntry`  | When an entry cannot be read                  |

### Kernel persistence

`createStatePersistence()` is the kernel's `persistence` option. The kernel loads state before any subsystem runs, so the adapter talks to IndexedDB directly, then falls back to `localStorage`, then to memory.

### Testing

```bash
pnpm exec vitest run --project node packages/state
BROWSERS=chrome,webkit pnpm exec vitest run --project browser packages/state
```

The browser tests include the M6 gate: the shared worker dies during a write, and no data is lost.

## Sync (`state/sync`)

The **Sync** subsystem (id `sync`, featurized, Tab scope). It gets the changes of the user to the server, **exactly once**, also after hours offline:

- **Entities**: `entity({ name, push, pull?, apply?, merge?, conflict? })` declares an entity type and returns a handle with `create`, `update`, `remove` and `pending`.
- **Outbox**: each change waits in an outbox until the server confirms it. When Storage runs, the outbox is the collection `sync.outbox.<name>`, so changes survive a reload.
- **No duplicates**: each change has a stable id. The push handler sends it as the `Idempotency-Key`, so a retry is applied once by the server. Two waiting changes to one entity merge, but only when the first was never sent.
- **One replayer**: the outbox is shared by every tab of the origin, and a Web Lock lets one tab send it at a time.
- **Failures**: transient failures retry with backoff, and later changes to the same entity wait behind them. Permanent failures (4xx) go to `failed` and `sync:failed`.
- **Conflicts**: `server-wins`, `client-wins`, `merge`, or `manual` with `resolve(id, choice)`.
- **Pull**: `pull(cursor)` gives changes from the server, and `apply` writes them. A waiting local change wins.
- **Pending work**: Device shows what waits, one entry for each entity type ("3 changes to todos waiting").

Network is required; Storage is late-bound. Design: [ARCHITECTURE §19.3](../../docs/ARCHITECTURE.md#193-sync) and the amended [Sync proposal](../../old-docs/proposals/sync_PROPOSAL.md).

### Entry points

| Import           | Contents                                                         |
| ---------------- | ---------------------------------------------------------------- |
| `@webkrnl/state` | `createSync`, `Outbox`, `mergeOps`, `isPermanent`, and the types |

### Usage

```ts
import { createSync, type ISyncControl } from '@webkrnl/state';

const kernel = new Kernel([...centralized, createStorage(), createNetwork(), createSync()], {
  router: queue.router,
});
await kernel.start();

const { commands, views } = kernel.unit<ISyncControl>('sync').control!;
const todos = commands.entity<Todo>({
  name: 'todos',
  push: async (change, { network }) => {
    const response = await network.commands.request<Todo>({
      url: `/todos/${change.entityId}`,
      method: change.op === 'delete' ? 'DELETE' : 'PUT',
      body: change.data ?? undefined,
      idempotencyKey: change.id,
      allowErrorStatus: true,
    });
    if (response.status === 409) return { conflict: response.data };
    if (response.status >= 400)
      throw Object.assign(new Error('push failed'), { status: response.status });
  },
  conflict: 'server-wins',
});

await todos.update('t1', { title: 'Buy tea', done: false }); // works offline too
views.state.subscribe(() => showBadge(views.state.getSnapshot().pending));
```

The push handler decides how a change reaches your API. Throw an error with a `status` of 4xx for a permanent failure.

### Recommended flow

1. **Push through Network** (`tools.network`), not `fetch`. Then the Auth token, the `401` refresh, the retries and the offline check all apply.
2. **Send `change.id` as the `Idempotency-Key`** on every push. On the server, keep each key with its result for as long as a device can stay offline (days), and scope it to the user. A key that comes back returns the first result and applies nothing.
3. **Answer conflicts with `409` and the current version**, and choose a strategy for each entity: `server-wins` for data that the server owns, `merge` for documents, `manual` when the user must decide.
4. **Return permanent errors as 4xx** (for example, `422` for invalid data), so Sync stops retrying, and transient errors as `5xx` or `429`, so it retries.
5. **Use Storage**, so the outbox survives a reload. The outbox holds user data, so it follows the sign-out rule (ARCHITECTURE §5.1): the changes of a user must not reach the next user of the device. Sync wipes the outbox and the cursors on sign-out by itself.
6. **Pull with a cursor** that the server gives, and let `apply` write to your local data (a Storage collection). A waiting local change wins over the server's version until it is pushed.

### Behaviour

| Situation                                               | Result                                                                                                        |
| ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------- |
| Sign-out, or another user signs in (ARCHITECTURE §5.1)  | The outbox (waiting, failed and conflicting changes) and the pull cursors are wiped, in memory and in Storage |
| A change while online                                   | Sent at once                                                                                                  |
| A change while offline                                  | Waits; `status` is `OFFLINE`; the pending work shows the count                                                |
| Back online                                             | The outbox is sent, oldest first, then a pull                                                                 |
| A response is lost and the request is sent again        | The server applies the change once (same idempotency key)                                                     |
| Transient failure (offline, timeout, 5xx, 429)          | The change stays; retry with backoff; later changes of the entity wait                                        |
| Permanent failure (other 4xx)                           | `failed`; `sync:failed`; `retryFailed()` puts it back                                                         |
| The server answers with a conflict                      | The entity's strategy decides; `manual` waits for `resolve`                                                   |
| Two tabs with the same outbox                           | One tab sends it at a time                                                                                    |
| A reload with changes in the outbox (Storage)           | The changes come back and are sent                                                                            |
| No Web Locks API (outside the supported browsers, §1.1) | Two tabs can push the same change at the same time; the idempotency key still makes the server apply it once  |
| `pause()`                                               | No automatic runs until `resume()`                                                                            |

### Options

| Option       | Default                                                                | Purpose                                                                                                          |
| ------------ | ---------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------- |
| `intervalMs` | `300_000`                                                              | Automatic runs while visible, or `false`.                                                                        |
| `retry`      | `{ retries: Infinity, baseMs: 1_000, strategy: 'exponential-jitter' }` | The retries after a transient failure (`IRetryOptions` of `@webkrnl/core`). `retryBaseMs` is deprecated (CC-09). |
| `name`       | `default`                                                              | The name of the outbox and of the Web Lock.                                                                      |

### Testing

```bash
pnpm exec vitest run --project node packages/state
```

`test/gate.spec.ts` is the M7 gate: offline work, then online with failures, and every change applied once while the pending work matches the outbox.
