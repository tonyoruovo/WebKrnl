# @webkrnl/global-state

> **Release candidate (`0.1.0-rc.2`).** Published to [GitHub Packages](https://github.com/orgs/webkrnl/packages/npm/package/global-state) and [JSR](https://jsr.io/@webkrnl/global-state).

The **Global State** subsystem: the platform's view of itself. It is a centralized subsystem (id `global-state`, Tab scope) that:

- **derives the platform status** from every unit's lifecycle and from pending work: `INITIALIZING`, `IDLE`, `BUSY`, `DEGRADED`, then `STOPPED` after shutdown;
- **decides admission**: `CRITICAL` work is always accepted, nothing else while `BUSY`, no `LOW` work while `DEGRADED`;
- **tracks pending work**, so the user can always see what is in progress (the Queue registers every packet in flight);
- **observes the environment**: online and page visibility. Its `online` field is the source for the platform: Network copies it, and an application reads it here (CC-09 item 1.4);
- **checks that a server answers**, with the reachability probe feature: `online` is `false` while the server does not answer, also when the browser still has a connection (CC-15);
- **identifies the tab**, with an id that survives reloads and is unique for duplicated tabs;
- **counts the tabs** of this origin that have the platform open and shown (`tabs`).

Design: [ARCHITECTURE §10.1](../../docs/ARCHITECTURE.md#101-how-the-three-centralized-subsystems-fit-together-m3), the reachability probe in [§10.1.1](../../docs/ARCHITECTURE.md#1011-the-reachability-probe-cc-15), the tab count in [§21.5](../../docs/ARCHITECTURE.md#215-the-tab-count-global-state), and the amended [Global State proposal](../../old-docs/proposals/global_PROPOSAL.md).

## Installation

```json
{
  "peerDependencies": {
    "@webkrnl/core": "workspace:*",
    "@webkrnl/global-state": "workspace:*"
  }
}
```

| Peer dependency | Why                                |
| --------------- | ---------------------------------- |
| `@webkrnl/core` | The kernel this subsystem runs on. |

## Usage

Register it with the kernel, usually first:

```ts
import { Kernel } from '@webkrnl/core';
import { createGlobalState } from '@webkrnl/global-state';

const kernel = new Kernel([createGlobalState(), ...subsystems]);
await kernel.start();
```

Read the status, pending work and environment from its view:

```ts
import type { IGlobalStateControl } from '@webkrnl/global-state';

const state = kernel.unit<IGlobalStateControl>('global-state').control!.views.state;
state.subscribe(() => {
  const { status, pending, online } = state.getSnapshot();
  statusBar.textContent = `${status}, ${pending?.length ?? 0} pending${online ? '' : ', offline'}`;
});
```

Ask for admission, or track work the Queue does not see:

```ts
const { commands } = kernel.unit<IGlobalStateControl>('global-state').control!;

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
requires: [{ target: 'global-state', kind: 'optional' }],
init: (ctx) => {
  const globalState = ctx.dependency<GlobalStateControl>('global-state');
  if (globalState && !globalState.commands.canAccept('LOW')) deferBackgroundWork();
},
```

## How the status is derived

| Condition (first match wins)                                           | Status         |
| ---------------------------------------------------------------------- | -------------- |
| a unit is initializing, or not started yet                             | `INITIALIZING` |
| a unit is `FAILED` or `DEGRADED`, or waits for a missing dependency    | `DEGRADED`     |
| a unit is `BUSY`, or pending work exceeds `busyThreshold` (default 50) | `BUSY`         |
| otherwise                                                              | `IDLE`         |

Global State leaves itself out of the count. On shutdown its status becomes `STOPPED`, and nothing is admitted.

## Reachability probe

`navigator.onLine` reports only a network connection. It does not see a captive portal, a VPN problem, or a network without internet. The reachability probe requests a URL that you give, and Global State shows `online: false` while the server does not answer.

```ts
import { createGlobalState, createReachabilityProbe } from '@webkrnl/global-state';

const kernel = new Kernel([
  createGlobalState({
    features: [createReachabilityProbe({ url: 'https://api.example.com/health' })],
  }),
  ...subsystems,
]);
```

- **The URL.** Use the health endpoint of your server. Any answer counts as reached: a 2xx, 3xx, 4xx or 5xx status, also without CORS headers. The probe refuses `localhost`, a name that ends in `.localhost`, a loopback address and `0.0.0.0` (`ProbeUrlError`). A page served with `https:` cannot use an `http:` URL. `isProbeUrl(value)` checks a value first.
- **The request.** A `no-cors` GET without cookies, referrer or cache. A failure of the network, of DNS or of TLS, a connection that closes before an answer, and a timeout (`timeoutMs`, 10 s) count as not reached. The request follows redirects, so a redirect to a server that is down counts as not reached. `pnpm check:reachability` checks this behavior in each browser engine.
- **The interval** depends on Settings: 30 s with `bandwidthMode: 'FULL'`, 2 min with `CONSERVATIVE`, 5 min with `MINIMAL` or the data saver. Without Settings, 30 s. Change the values with `intervalMs`. After each failure the wait doubles, up to 8 times the interval. Each wait varies by up to 10 %, so many clients do not check at the same time.
- **Pauses.** The probe pauses while the browser is offline or the page is hidden. It checks at once when the browser is online again, and when the page is shown and the wait has passed.
- **The result.** `state.reachable` of Global State is `true`, `false`, or `null` (no probe, or no result yet). `state.online` is `false` while `reachable` is `false`. When the probe stops or is switched off, `reachable` becomes `null`. The probe has its own state (`global-state/reachability`: `reachable`, `checkedAt`, `failures`, `mode`, `nextCheckAt`) and a command `check()`.
- **Other code** can set the result with the command `setReachable(true | false | null)` of Global State, for example after a request to your server fails.

| Option        | Default                                                  | Purpose                                                  |
| ------------- | -------------------------------------------------------- | -------------------------------------------------------- |
| `url`         | (required)                                               | The URL to request. Not local.                           |
| `intervalMs`  | `{ FULL: 30000, CONSERVATIVE: 120000, MINIMAL: 300000 }` | The time between two checks, for each bandwidth mode.    |
| `timeoutMs`   | `10000`                                                  | The time to wait for an answer.                          |
| `fetch`       | `globalThis.fetch`                                       | Replaces `fetch`, for tests.                             |
| `environment` | `createBrowserEnvironment()`                             | Where the probe reads the connection and the visibility. |

## Tab identity

The tab id is kept in `sessionStorage`, so a reload keeps it. A duplicated tab copies `sessionStorage`, so the stored id can belong to another tab. Each tab holds the Web Lock `platform:tab-id:<id>` while its page is shown. When the lock of the stored id is free, Global State keeps the id at once. When the lock is held, or without Web Locks, it asks the other tabs over a `BroadcastChannel` whether the id is taken, and mints a new id if a live tab answers. `resolveTabIdentity()` is exported for use on its own.

## Tab count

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

## Options

| Option          | Default                        | Purpose                                                                                                     |
| --------------- | ------------------------------ | ----------------------------------------------------------------------------------------------------------- |
| `busyThreshold` | `50`                           | Pending work above which the platform is `BUSY`.                                                            |
| `environment`   | `createBrowserEnvironment()`   | Where `online` and `visible` come from.                                                                     |
| `tabIdentity`   | browser defaults               | Storage, channel, probe timeout, locks and page events; `false` turns tab identity off (the id is `'tab'`). |
| `now`           | the kernel clock (`ctx.now()`) | Clock for `startedAt`. Deprecated: give `now` to the kernel (CC-09).                                        |
| `tabCount`      | browser defaults               | Locks, channel, page events and `intervalMs` of the tab count; `false` turns it off (`tabs` stays 1).       |
| `features`      | none                           | Extra features, for example `createReachabilityProbe` (ARCHITECTURE §24.5).                                 |

## Testing

```ts
import { createTestPlatform } from '@webkrnl/core/testing';
import { createGlobalState, createStaticEnvironment } from '@webkrnl/global-state';

const environment = createStaticEnvironment();
const platform = createTestPlatform([
  createGlobalState({ environment, tabIdentity: false }),
  mySubsystem,
]);
await platform.start();
environment.set({ online: false }); // simulate going offline
```

From the repository root:

```bash
pnpm exec vitest run --project node packages/global-state
```
