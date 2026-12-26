# Changelog

All `@webkrnl/*` packages share one version (fixed versioning). Each release has one section. Since 2026-10-10 the packages are release candidates (`0.1.0-rc.N`). The private root package stays at `0.0.2` (docs/PLAN.md §4.1).

The same history, with the reasons for each change, is in [`docs/devlog.md`](docs/devlog.md).

## Unreleased (after 0.1.0-rc.2)

### Conformance rules, part 1 (2026-12-26: CC-35, M21)

- Added (`@webkrnl/core`): the entry point `@webkrnl/core/conformance`. `runKernelConformance` checks the kernel against 37 rules (`KRN-01` to `KRN-37`), and `runUnitConformance` checks any subsystem definition against 12 rules (`UNIT-01` to `UNIT-12`), the sign-out wipe included. Each suite returns a report with one result for each rule id. `runConformanceRules` and `assertRule` run rules of your own in the same format.
- Docs: [`docs/CONFORMANCE.md`](docs/CONFORMANCE.md), the rules with their sources and procedures, and 8 design patterns. ARCHITECTURE §28 has the design.
- Added (CI): `pnpm check:conformance` checks that each rule of the document has an entry in a suite, with the same level.

### Fixes from the first run of the documentation generator (2026-12-26: CC-44)

- Fixed (every package): the declarations in `dist/` name the built file of each relative import (`./x.js`, `./x/index.js`). A project with `moduleResolution: nodenext` got no types from `0.1.0-rc.2` and the canary builds before this fix. `pnpm release:check` now fails on a relative import without `.js` in `dist/*.d.ts`.
- Fixed (docs): nine TSDoc links with old names or type parameters, and three Markdown links to files that moved. `pnpm check:links` checks both kinds of link.
- Added: the git tag `v0.1.0-rc.2`, on the commit that was published (`8f562ef`). `node scripts/release.ts tag` tags each release from now on.
- Changed (canary): the release `canary` shows its own URLs in its notes.

### Research: device-to-device communication (2026-12-26: CC-29)

- Docs: the CC-29 spike ([`spikes/m20-peer/FINDINGS.md`](spikes/m20-peer/FINDINGS.md)). Two browsers connect with a WebRTC data channel and no ICE server, a signed SDP stops a relay in the middle, and a wire envelope crosses unchanged.
- Docs: ARCHITECTURE §27 has the design of a peer transport for the Global scope, with the answers of the owner: trust on first use with a short code, both paths by default, and modes with no server for the data. Nothing is implemented. The owner suspended the work until after the 1.0 release, with WebRTC (CC-28).
- Added (CI): the input `spike` of `ci.yml` runs a spike on Linux with the browsers of Playwright, and keeps its results.

### The options of the platform, the canary build and the runtimes (2026-12-25: CC-40, CC-41, CC-42)

- **Breaking (`@webkrnl/platform`):** `IPlatformOptions` has one key for each subsystem: `state`, `security`, `transport`, `diagnostics` and `branding`. The options of a feature keep its name inside the key: `createPlatform({ state: { storage: false }, security: { auth: { handlers } }, branding: { translation: { ... } } })`. The 16 keys of the features at the top level are gone. The defaults did not change.
- Added (`@webkrnl/platform`): `IPlatformStateOptions`, `IPlatformSecurityOptions`, `IPlatformTransportOptions`, `IPlatformDiagnosticsOptions` and `IPlatformBrandingOptions`. Each one has `features`: more features of the subsystem, from the application.
- Changed (templates): `createAppPlatform(overrides)` merges the options of a subsystem with its own, one feature at a time.
- Added: a canary build after each push to `staging`, on the releases of the repository (`canary-<date>-<time>` and `canary`), not on npm or JSR. See [`docs/CANARY.md`](docs/CANARY.md).
- Added: [`docs/RUNTIMES.md`](docs/RUNTIMES.md), the runtimes of each package (browsers, Deno, Node.js, Workers, Bun, LLRT), from `scripts/runtimes.ts`. `pnpm check:runtimes` checks it, and `node scripts/runtimes.ts jsr --apply` sets it on JSR.
- Added (CI): the runtime gate on Bun. Each boot case of the platform starts, each unit runs, and the platform stops.
- Docs (ARCHITECTURE §11.2.1): a route source gives the pathname only. A change of the query or the hash is not a path change. A change of a param value is.

### UI adapters (M19, 2026-12-24: CC-25)

- Added: `@webkrnl/react`. `useView` (with `useSyncExternalStore`), `<WebKrnlProvider platform router? start?>`, `usePlatform`, `useUnit`, `useT`, `createReactRouterRouteSource` (a React Router 7 or 8 data router), `WebKrnlContext` and `WebKrnlNotInstalledError`. Peer: React 19.
- Added: `@webkrnl/svelte`. `viewStore` (a `Readable` of `svelte/store`), `setPlatform`, `getPlatform`, `unitStore`, `translator`, `createSvelteKitRouteSource({ afterNavigate, path })`, `WEBKRNL_KEY` and `WebKrnlNotInstalledError`. Peer: Svelte 5.
- Added: `@webkrnl/angular`. `viewSignal` (a read-only `Signal`), `provideWebKrnl(platform, { router?, start? })`, `injectPlatform`, `injectUnit`, `injectT`, `createAngularRouterRouteSource`, `WEBKRNL_PLATFORM` and `WebKrnlNotInstalledError`. Peer: Angular 21 or 22, the majors that Angular supported on 2026-12-24.
- None of the three imports a router: each names the shape of the router that it reads. The repository has 31 packages.
- Changed (PLAN §4.2): the alpha validation adds Angular, and the adapters.

### The groups (M19, 2026-12-24: CC-19, in progress)

- Added (`@webkrnl/core`): `defineGroup({ id, members, scope? })`, a subsystem whose features are subsystems, its members (ARCHITECTURE §26.3). A member keeps its own scope, kind, `receive` and `subscribes`, and the kernel addresses it by its full id (`state/settings`): requests, broadcasts, the send rule and the Page scope use the member. New types: `IGroupDraft`, `TDefinedGroup`. New option of `ISubsystemDefinition`: `group`.
- Added (`@webkrnl/core`): inside a group, a dependency target names a member of the same group first. In Sync, `device` is `state/device`, and the probe of Device finds its parent as `device`. A member still works alone in a test.
- **Breaking (the State group):** `@webkrnl/global-state`, `@webkrnl/settings`, `@webkrnl/storage` and `@webkrnl/sync` merge into `@webkrnl/state`, and are no longer published. `createState({ device, settings, storage, sync, features })` returns the group `state`. Global State is now **Device**: `createDevice`, `DEVICE_ID` (`'device'`), `IDeviceControl`, `IDeviceData`, `IDeviceOptions`. The full ids are `state/device`, `state/settings`, `state/storage` and `state/sync` (and `state/device/reachability`, `state/device/tab-count`). `@webkrnl/storage/worker` is `@webkrnl/state/storage-worker`. The persisted state of the old ids is not moved (owner decision, Q13).
- **Breaking (`@webkrnl/platform`):** the option `globalState` is `device`, and `IPlatformControls` keys the members of State by full id (`platform.unit('state/settings')`, `platform.controls['state/sync']`). `platform.ids` lists the group and its members. The adapters, the templates and the examples use the full ids.
- **Breaking (the Security group):** `@webkrnl/auth`, `@webkrnl/crypto` and `@webkrnl/consent` merge into `@webkrnl/security`, and are no longer published. `createSecurity({ auth, crypto, consent, features })` returns the group `security`: Crypto and Consent are on by default, Auth only with its options. The full ids are `security/auth`, `security/crypto` and `security/consent`. `@webkrnl/crypto/worker` is `@webkrnl/security/crypto-worker`. The platform builds the group, and `IPlatformControls` keys the members by full id.
- **Breaking (the Diagnostics group):** `@webkrnl/logger` and `@webkrnl/analytics` merge into `@webkrnl/diagnostics`, and are no longer published. `createDiagnostics({ logger, analytics, features })` returns the group `diagnostics`: the Logger by default, Analytics only with its options. The full ids are `diagnostics/logger` and `diagnostics/analytics`. The platform sends the errors without a caller to `diagnostics/logger`.
- The repository now has 20 packages: `core`, the five groups (`state`, `security`, `transport`, `diagnostics`, `branding`), `platform`, the four adapters, the server packages and `create`.
- **Breaking (the Transport group):** `@webkrnl/hub`, `@webkrnl/notification`, `@webkrnl/queue`, `@webkrnl/realtime` and `@webkrnl/network` merge into `@webkrnl/transport`, and are no longer published. `createTransport({ queue, notification, hub, realtime, network, features })` returns `{ subsystem, router }`: the group `transport` (centralized, because the Queue and the Notification Center are) and the router of the Queue for the kernel. The full ids are `transport/queue`, `transport/notification`, `transport/window` (the hub), `transport/realtime` and `transport/network`. `@webkrnl/realtime/worker` is `@webkrnl/transport/realtime-worker`, and `@webkrnl/realtime/conformance` is `@webkrnl/transport/conformance` (the server packages, the server templates and the gates use it). New type `TTransportMembers`. The Queue no longer has its own copy of `IFanOutOptions`.
- **Breaking (the Branding group):** `@webkrnl/design-system` and `@webkrnl/translation` merge into `@webkrnl/branding`, and are no longer published. `createBranding({ designSystem, translation, features })` returns the group `branding`. The full ids are `branding/design-system` (still Page scope, so it renews on a change of the path) and `branding/translation`. `@webkrnl/translation/worker` is `@webkrnl/branding/translation-worker`. The adapters read Translation as `branding/translation`.
- **Breaking (`@webkrnl/core`):** `watchSignOut` watches `security/auth` by default (new constant `AUTH_TARGET`). `createTestAuth({ members? })` returns the group `security` with the member `auth`, and other members of the group on request (new type `ITestAuthOptions`).
- Changed: the other packages keep copies of the full ids (`DEVICE_ID = 'state/device'` in Network, Sync, Realtime, Analytics and the Queue; `STORAGE_ID = 'state/storage'`; `SETTINGS_ID = 'state/settings'`, also new in the Design System). The test of the copies checks each one.
- Added (`@webkrnl/core`): centralized members. A centralized member cannot be disabled (`CentralizedDisableError`). A group with a centralized member is centralized: it starts with the centralized subsystems, stops after the featurized ones, and cannot be disabled or unloaded. A centralized member cannot require a featurized unit.

### The bible (M19, 2026-12-24: CC-26)

- Added: `docs/bible/`, the reference for a new reader. The index and the words, one page for each primitive (unit, view, packet, scope, processor), the rules of the code for a human reader, and cookbooks. The recipes `bible/app-subsystem` and `bible/offline-change` run in Node and in the browser.
- Changed: `pnpm check:examples` also runs the recipes of `docs/bible/cookbooks/`.

### Scaffolder servers (M19, 2026-12-24: CC-31, part 2)

- Added (`@webkrnl/create`): `--server none|plain|express|nest|next` and `--platform node|deno|bun|workers`. The server is a package of its own in `server/`. `plain` runs on each runtime, `express`, `nest` and `next` on Node only, and the command refuses another pair. New: `SERVERS`, `SERVER_PLATFORMS`, `SERVER_SUPPORT`, `SERVER_PORT` (8787), `isServer`, `isServerPlatform`, `isSupportedServer`, and the types `TServer` and `TServerPlatform`. `IScaffoldOptions` has `server` and `platform`, and `IScaffoldResult` has them too.
- Each server answers the WebKrnl socket (`/socket`), the HTTP fallback (`/global`), the notes of Sync (`/api/notes`) and a health check (`/health`). Its generated test runs the conformance runner of `@webkrnl/realtime` against it, in its own runtime. `src/auth.ts` has `demoUserOf`, which accepts any token: the README says to replace it before production.
- Changed (`@webkrnl/create`): `mock-api.ts` of the apps is now `dev-api.ts` (`devApi()`). Without a server it is the mock of the API. With a server it sends `/api`, `/health`, `/socket` and `/global` to the server. The Angular app has no mock with a server, and its `npm run api` starts the server.
- Changed (CI): `pnpm check:templates` also checks each supported server alone (`typecheck`, `test`) and one full pair (`--template vue --server express`) through the proxy of the client. The job "Scaffolder templates" installs Deno and Bun.
- Changed (format): Prettier writes `.jsonc` files without trailing commas.

### Scaffolder templates (M19, 2026-12-24: CC-31, part 1)

- Added (`@webkrnl/create`): the templates `react` (React 19, a React Router data router, `@webkrnl/react`), `svelte` (Svelte 5, `@webkrnl/svelte`, `svelte-check`) and `angular` (Angular 22, zoneless, the Angular CLI, `@webkrnl/angular`). `npm init @webkrnl <folder> -- --template react|svelte|angular`. Each app has the page, the `notes` entity of Sync and the generated test of the other templates.
- The `angular` app has a mock API that is a server of its own (`npm run api`, port 8787), because the dev server of Angular takes no Vite plugin. Its `pnpm-workspace.yaml` lets pnpm 11 install the Angular CLI.
- Changed (`@webkrnl/create`): with `--local`, each app with a framework gets TypeScript `paths` for it (`LOCAL_PATHS` is now one list for each template). The shared files now include `README.md` and `tests/offline.test.ts`, and a file of a template replaces a shared file with the same path.
- Changed (CI): `pnpm check:templates` runs the `typecheck`, `test` and `build` scripts of each app (it ran `typecheck` only). The browser gate of `@webkrnl/create` covers the five templates (`TEMPLATES=` selects some).

### Fixes from the boot cost (2026-12-24: CC-37, CC-36, CC-38)

- Fixed (`@webkrnl/crypto`, CC-37): in WebKit, Storage and Crypto waited 5 s at each boot after the first visit. A WebKit shared worker never ends a read of a stored `CryptoKey`, so the worker did not answer the handshake. In a worker, `KeyStore.open` now writes a test key in a transaction that it aborts, before it reads, and throws the new `KeyStoreUnsupportedError` at once when the write fails. It also closes the database when it fails. In WebKit the catalogue now boots in about 0.9 s (it was 5.8 s).
- Fixed (`@webkrnl/global-state`, CC-36): a reload no longer waits 100 ms for the tab identity. Each tab holds the Web Lock `platform:tab-id:<id>` while its page is shown, and a stored id whose lock is free is kept at once. When the lock is held (a duplicated tab), the probe on the `BroadcastChannel` runs as before, and it now ends at the first answer. New options of `ITabIdentityOptions`: `locks` and `page`.
- Added (CI): the browser job runs `packages/global-state/test/tab-identity.e2e.spec.ts`, which reloads and duplicates real tabs in each engine.
- Fixed (`@webkrnl/core`, CC-38): a Deno process did not end after `platform.stop()`. The scheduler (`createScheduler`) listened on its `MessageChannel` all the time, and Deno has no `unref()` for a port. The scheduler now opens its channel when a task waits, and closes it when the queue is empty.
- Changed (`@webkrnl/core`): `after` and `every` with `{ unref: true }` call `Deno.unrefTimer` in Deno.
- Added (`@webkrnl/core`, 2026-12-24): the timer option `waitUntil`. `after` and `every` give it a promise when they start. `after` settles the promise when the call runs (also when it throws) or is cancelled, and `every` settles it when it stops. In a Cloudflare Worker, pass `(promise) => ctx.waitUntil(promise)`.
- Added (CI): the Deno job boots and stops each case of the boot cost with the sanitizers of `Deno.test` (`tests/deno/stop.deno.ts`), and in a process of its own that must end by itself (`tests/deno/exit.deno.ts`).
- Measured (CI runs 51590283997 and 51655196557): the base boots in 1 to 2 ms in Deno (it was 104 ms) and in 9 to 23 ms in Chromium and WebKit (it was 112 to 124 ms). The catalogue boots in 813 to 887 ms in WebKit (it was 5.4 s). Open (CC-39): in Chromium the catalogue got slower (95th percentile 1455 and 1707 ms, it was 634 ms), and the cause is not known yet. See `docs/BOOT-COST.md`.

### Server runtimes (M18, 2026-12-23: CC-23, CC-24)

- Added: `@webkrnl/server-core`, the server handler of the Global wire protocol (ARCHITECTURE §25.1). `createServerCore({ authenticate, audience?, bus?, ... })` returns a handler with `connect(socket, request)`, `handleHttp(request)` and `close()`. The application finds the user with `authenticate({ token, request })`. A Global broadcast goes to the other connections of the same user, a window envelope to the same user on the same window id, and the handler never sends a message back to its sender. `createMemoryBus()` shares messages between cores. Also `tokenOf`, `isReservedTopic`, `isKnownReservedTopic`, `GLOBAL_TOPIC`, `WINDOW_TOPIC_PREFIX`, `SERVER_CLOSE_CODE`, `SERVER_CORE_DEFAULTS` and `ServerCoreOptionsError`.
- Added: the runtime bindings (ARCHITECTURE §25.2). `@webkrnl/server-node` (`attachWebKrnl`, `createNodeHttpHandler`, `createNodeServer`, with `ws`), `@webkrnl/server-deno` (`createDenoHandler`), `@webkrnl/server-bun` (`createBunHandlers`) and `@webkrnl/server-workers` (`createWorkersHandler`, `createHubObject`, a Durable Object).
- Added (CC-30): the framework wrappers. `@webkrnl/express` (`createExpressWebKrnl`: `{ middleware, attach }`), `@webkrnl/nest` (`attachToNest`, `webkrnlProvider`, `WEBKRNL_CORE`) and `@webkrnl/next` (`createNextHandlers`: `{ GET, POST }` for the App Router). They do not depend on their frameworks. A new CI job runs the conformance runner against a real Express app and a real Nest app.
- Added (CC-20): the measurement of the boot cost (`tests/boot/boot.ts`) on Node, Bun, Deno and the browsers, on demand in CI (`-f boot_cost=true`). `docs/BOOT-COST.md` has the first tables, and three findings for later (CC-36, CC-37, CC-38).
- Changed: question Q3 of the PLAN. The project publishes a server handler as well as the wire protocol (owner decision, 2026-12-23).
- Changed (lint): a type-only import of a Node module is allowed outside an I/O file. It has no effect at run time.
- **Breaking (`@webkrnl/storage`, 2026-12-24):** Storage no longer exports `isNil`. Import it from `@webkrnl/core`, which has the one copy of the project (owner request). Its parameter type is now `unknown`, not `any`.
- Fixed (`@webkrnl/server-core`, 2026-12-24): the frames that waited for the identity of a socket stop when the socket closes while they run.
- Added (CI): the Deno job also runs the M18 gate on Deno, a new job "Bun smoke tests" runs it on Bun, and a new job "Workers gate (workerd)" runs it in Miniflare. Miniflare is installed beside the repository, not in the lockfile.

### The reachability probe (M17, 2026-12-23: CC-15)

- Added (`@webkrnl/global-state`): `createReachabilityProbe({ url, intervalMs?, timeoutMs?, fetch?, environment? })`, a feature of Global State (`global-state/reachability`, ARCHITECTURE §10.1.1). It sends a `no-cors` GET to the URL. Any answer counts as reached, and a failure of the network, of DNS or of TLS, or a timeout, counts as not reached. The interval depends on Settings: 30 s (`FULL`), 2 min (`CONSERVATIVE`), 5 min (`MINIMAL` or the data saver). It doubles after each failure, up to 8 times, and the probe pauses while the browser is offline or the page is hidden. New constants: `REACHABILITY_ID`, `DEFAULT_PROBE_INTERVALS`, `DEFAULT_PROBE_TIMEOUT_MS`, `PROBE_MAX_BACKOFF_FACTOR`. New types: `IReachabilityOptions`, `IReachabilityData`, `IReachabilityControl`, `TProbeBandwidthMode`.
- Added (`@webkrnl/global-state`): `ProbeUrlError` for a URL that is not valid: not an absolute `http:` or `https:` URL, a user name or password in the URL, a local host (`localhost`, `*.localhost`, `127.0.0.0/8`, `[::1]`, `0.0.0.0`), or an `http:` URL in a page served with `https:`. `isProbeUrl(value)` checks a value.
- Added (`@webkrnl/global-state`): the field `reachable` (`true`, `false` or `null`) of the state, and the command `setReachable(reachable)`. Other code can set the result too.
- Changed (`@webkrnl/global-state`): `online` is `false` while `reachable` is `false`. Without a probe, `reachable` stays `null`, and `online` does not change.
- **Breaking (types, `@webkrnl/global-state`):** `IGlobalStateData` has the new required field `reachable`, and `IGlobalStateControl.commands` has `setReachable`. Code that builds these objects by hand, for example a fake in a test, must add them.
- Added (`@webkrnl/create`): the templates add the probe in `src/platform.ts`, with a `PROBE_URL` constant. The option `--probe-url <url>` sets it. Without it, the command asks in a terminal, and Enter keeps the default `https://www.gstatic.com/generate_204` (`DEFAULT_PROBE_URL`). Without a terminal, it uses the default. `probeUrlProblem(url)` checks a URL with the rule of `isProbeUrl`.
- Added: `pnpm check:reachability` (`scripts/reachability-experiment.ts`) checks, in each browser engine, that a `no-cors` request tells "the server answered" from "not reached". CI runs it. The results of 2026-12-23 are in `docs/proposals/CC-15-PROBE-RESULTS.md`.

### Type check of the scaffolder templates (2026-12-23)

- Added: `pnpm check:templates` scaffolds each template of `@webkrnl/create` with `--local`, installs it, and runs the `typecheck` script of the app. CI runs it in the new job "Scaffolder templates". `pnpm check` runs it too.
- Fixed (`@webkrnl/create`): the Vue template asked for `vue-router` `^4.5.0`, but `@webkrnl/vue` has a peer dependency on `^5.4.0`. The template now asks for `^5.4.0`.
- Fixed (`@webkrnl/create`): the page of the Vue template read `designSystem.views` when the Design System may not run. It now reads `designSystem?.views`.
- Changed (`@webkrnl/create`): with `--local`, the `tsconfig.json` of the Vue app has `paths` for `vue` and `vue-router`, so TypeScript sees one copy of each (the `{{localPaths}}` placeholder). An app from the registry does not change.

### Kernel capabilities (M16, 2026-12-23: CC-11, CC-22, CC-16, CC-02, CC-18)

- Added (`@webkrnl/core`, CC-11): a lifecycle status `DISABLED`, the kernel option `disabled`, and `disable(reason?)` and `enable()` on `IUnitHandle` (ARCHITECTURE §24.1). A unit that requires a disabled unit is suspended until it runs again. A disabled feature does not make its parent `DEGRADED`. The kernel does not persist the switch: the application keeps its own record. New error: `CentralizedDisableError`.
- **Breaking (`@webkrnl/core`, CC-11):** `TUnitStatus`, `UNIT_STATUSES` and `TRANSITIONS` have the new status `DISABLED`. Code with an exhaustive `switch` over the statuses must handle it. Global State does not count a disabled unit, Auth does not wait for a disabled Storage, and the Queue dead-letters a packet for a disabled target at once.
- Added (`@webkrnl/core`, CC-22): `kernel.load(definition)`, `kernel.unload(id)` and `kernel.has(id)` (ARCHITECTURE §24.2). A load is checked like the constructor, and a failed check leaves the kernel unchanged. A loaded unit cannot replace a unit with the same id (owner decision). New errors: `DuplicateUnitError` and `FeatureConflictError` (both extend `UnitDefinitionError`), and `KernelStoppedError`.
- Changed (`@webkrnl/core`): the constructor throws `DuplicateUnitError` for two units with the same id. It extends `UnitDefinitionError`, so a `catch` for that class still works. `UnitDefinitionError.name` has the type `string`, so a subclass can set its own name.
- Added (`@webkrnl/core`, CC-16): the readable keys of the state are a type parameter, `TReadable` (the owner chose the name on 2026-12-23), of `IStateDefinition`, `IStateCell`, `IUnitContext`, `IUnitDefinition`, `ISubsystemDefinition` and `TExposurePolicy`. `defineUnit`, `defineSubsystem` and `createStateCell` infer it from the policy. New types: `TReadableKeys`, `TPolicyShape`, `TUnitDraft`, `TDefinedUnit`, `TSubsystemDraft`, `TDefinedSubsystem`.
- **Breaking (types, `@webkrnl/core`, CC-16):** `ctx.state.readable` is `IView<Pick<S, TReadable>>`, not `IView<Partial<S>>`. A readable key is never optional, and a private key is not in the type. A policy written by hand with `readable: true` needs the key in `TReadable` (the default is `never`), or the type does not show it. `TExposurePolicy<S, TReadable>` requires `readable: true` for each key in `TReadable`.
- Added (`@webkrnl/core`, CC-16): `IStateCell.readableKeys`, the readable keys at run time. `IUnitDefinition` and `ISubsystemDefinition` take a fourth type parameter `TId`, the literal id.
- Added (`@webkrnl/core`, CC-16): `kernel.controls`, one property for each unit, typed from the literal ids of the constructor (`TKernelControls`, `TControlsOf`, `TControlOf`). A known unit is `C | undefined`, a unit for a later load (the second type parameter of `Kernel`) is `?: C`. `kernel.unit(id)` returns the precise type for a known id. New validators: `isControlInterface` (returns `value is C`) and `assertControlInterface` (throws `ValidationError`).
- **Breaking (types, every subsystem, CC-16):** the `views.state` of each control type is `IView<IXData>`, not `IView<Partial<IXData>>`: every key of the data of a pre-made subsystem is readable. Each `createX` returns `ISubsystemDefinition<IXData, IXControl, keyof IXData, typeof X_ID>`, so a kernel knows the id. The Global feature of Realtime had no readable key in the type of its view. It now has all of them.
- Added (`@webkrnl/core`, CC-02): `createControlInterface(ctx, { commands, views })` builds a control interface: `{}` for a missing part, and `views.state` when the policy has a readable key and the author gives none. It throws `ValidationError` for a command that is not a function or a view without `getSnapshot` and `subscribe`. New types: `IControlParts`, `TControlInterfaceOf`, `TControlCommands`, `TControlViews`.
- Added (`@webkrnl/core`, CC-18): `withFeatures(definition, features)` adds features to a subsystem without changing it, and throws `FeatureConflictError` for the id of a built-in feature (owner decision: add only). New type: `TWithFeatures`.
- Added (CC-18): a `features` option in Analytics, Auth, Consent, Crypto, the Design System, Global State, the Logger, Network, the Notification Center, the Queue, Realtime, Settings, Storage, Sync and Translation. The Window transport of the Hub takes the new `IWindowTransportOptions`, which adds `features` to `IWindowClientOptions`.
- Added (`@webkrnl/platform`): `platform.controls`, `platform.load(unit)` and `platform.unload(id)`. The option `kernel` takes `disabled` and `random`. `createPlatform` infers the units of the app from `options.units`. The package re-exports `isControlInterface` and `assertControlInterface`.
- **Breaking (types, `@webkrnl/platform`):** `IPlatform` and `IPlatformOptions` have type parameters (with defaults), and `IPlatform.ids` is the current list of subsystem ids, which `load` and `unload` change.
- Fixed (`@webkrnl/create`): the templates used the names `Platform` and `PlatformOptions`, which the rename of M15 removed. They now use `IPlatform` and `IPlatformOptions`, and they read the controls with `platform.controls` and `assertControlInterface` in place of `!`.

### Owner decisions of 2026-12-23 (C-06, C-14, CC-01, CC-09)

- Changed (`@webkrnl/core`, C-14): no import cycle is left between runtime files. A module imports types from the `*.types.ts` file that declares them, and never imports the `shared` barrel, which re-exports the kernel. The helpers that construct a class of a main file moved into that file (`createHost`, `defaultBudget`, `createPortTransport`, `createChannelTransportPair`, `createInRealmTransportPair`, `directRouter`). The exports of the package did not change.
- **Breaking (types, `@webkrnl/core`, C-14):** `SerializedError` is now `ISerializedError`, in `transport.types.ts`. The types of `@webkrnl/core/testing` are now `ITestClock`, `IMemoryPersistence`, `ITestPlatform` and `ITestAuth`. The testing entry is split into `testing.ts`, `testing.types.ts` and `testing.const.ts`.
- Changed (`@webkrnl/realtime`, C-14): `IConformanceOptions` and `IConformanceResult` moved to `realtime.types.ts`. `@webkrnl/realtime/conformance` still exports them.
- Added (C-14): `pnpm check:structure` reports runtime code in a types file, an exported type outside a types file, and an import cycle between runtime files. A cycle through a file without runtime code is allowed.
- Added (`@webkrnl/core`, CC-09 item 1.1): `ctx.now()`, `ctx.ids()` and `ctx.random()` read the clock, the id source and the random source of the kernel. The new kernel option `random` sets the random source. Its default reads `crypto.getRandomValues`.
- Deprecated (CC-09 item 1.1): the `now` option of Analytics, Auth, Consent, Global State, Logger, Network, the Notification Center, the Queue, Settings and Sync, the `random` option of Analytics, Network and the Queue, and the `ids` option of the Queue and Sync. When an option is set, it still wins. Without it, the subsystem reads the kernel (`ctx.now()`, `ctx.random()`, `ctx.ids()`). A later release removes these options. The Window transport of the Hub gives `ctx.random()` to its client when `random` is not set.
- Added (`@webkrnl/core`, CC-09 item 1.5): the timer helpers `after(ms, run, options?)`, `every(ms, tick, options?)` and `sleep(ms, signal?)` are public. `after` and `every` return a cleanup function. The option `{ unref: true }` lets a Node process exit while the timer waits. `sleep` rejects with the reason of the signal. New type: `ITimerOptions`.
- Changed (CC-09 item 1.5): Analytics, Auth, Global State, the Hub, Network, the Queue, Realtime, Storage and Sync use the timer helpers of `@webkrnl/core`. Their own copies are deleted, and so is `queue.io.ts`, which had only the copy.
- Added (`@webkrnl/core`, CC-09 item 1.3): one status type for circuit breakers, `TCircuitStatus` (`'closed' | 'open' | 'half-open'`), and its validator `isCircuitStatus`.
- **Breaking (`@webkrnl/network`, CC-09 item 1.3):** `TBreakerStatus` and `isBreakerStatus` are removed. `IBreakerState.state` is a `TCircuitStatus` of `@webkrnl/core`. The values did not change.
- **Breaking (`@webkrnl/notification`, CC-09 item 1.3):** `TCircuitStatus` and `isCircuitStatus` moved to `@webkrnl/core`, and the values are now lower case: `'closed'`, `'open'` and `'half-open'` (they were `'CLOSED'`, `'OPEN'` and `'HALF_OPEN'`). Code that compares `ICircuitState.status` with the old strings must change.
- Added (`@webkrnl/core`, CC-09 item 1.2): `IRetryOptions` (`retries`, `baseMs`, `strategy`), one shape for the retries of every subsystem.
- Added (CC-09 item 1.2): a `retry` option in Auth (refresh), the Hub (reconnection of the Window client), Network (also for each request), the Queue, Realtime (reconnection) and Sync. The Hub and Sync now accept a limit (`retry.retries`). The default is still no limit.
- Deprecated (CC-09 item 1.2): `refreshRetries` (Auth), `retryBaseMs` (Hub, Network, Realtime, Sync), `retries` (Network, and in a request), `maxRetries`, `retryBaseMs` and `retryStrategy` (Queue), and `maxAttempts` (Realtime). When both are set, the key of `retry` wins. A later release removes the old options.
- Documented (CC-09 item 1.4): Network and Global State both keep an `online` field. Global State is the source. Network copies it while Global State runs and reads the browser without it. An application reads `online` from Global State.
- Changed (C-06): every exported array and object is frozen at run time (`Object.freeze`, or `deepFreeze` for nested values) and read-only in its type. Code that changed one of these constants now throws in strict mode. The affected constants include `DEFAULT_SENSITIVE_PATTERNS` (Logger), `DEFAULT_CATEGORIES` (Consent), `TRANSITIONS` (core, every list too), `WireEnvelopeSchema` (core), the default tokens and theme of the Design System, `BUILT_IN_SETTINGS` (Settings) and `JSON_PROTOCOL` (Realtime).
- **Breaking (`@webkrnl/core`, C-06):** `RUNNING_STATUSES` is a frozen tuple, not a `Set`, because a `Set` cannot be frozen. Use the new validator `isRunningStatus(status)` in place of `RUNNING_STATUSES.has(status)`. New type: `TRunningStatus`.
- **Breaking (`@webkrnl/network`, C-06):** `RETRYABLE_STATUSES` is a frozen tuple, not a `Set`. Use the new validator `isRetryableStatus(status)` in place of `RETRYABLE_STATUSES.has(status)`.
- Changed (C-06): the module-level lookup tables that are not exported are built on first use, by a factory over an unexported variable (Network, Platform, Queue, Storage, Translation). Storage uses `isUnderlyingPlatform` in place of its own copy of the platform list. The memory store of Storage is created on the first call of `useMemoryStore`.
- Added (C-06): `pnpm check:structure` reports an exported array or object that is not frozen, an exported `Set` or `Map`, and a module-level array or object that is built at load time.
- Added (`@webkrnl/core`, C-06): `namedValues(tuple)` makes a frozen object that names each value of a value list, and the types `TNamedValues`, `TConstantName` and `TReplaceAll`. New public constants: `UNIT_STATUS`, `DEPENDENCY_KIND`, `IMPORTANCE`, `LOG_LEVEL`, `SCOPE`, `HOST_KIND`, `CIRCUIT_STATUS` and `SUBSYSTEM_KIND`. New: `TSubsystemKind` and `isSubsystemKind`. `ISubsystemDefinition.kind` is a `TSubsystemKind`.
- Changed (C-06): a value with one meaning that the code used in 4 or more places is now a constant that groups the related values. Every package reads the value lists of `core` by name (`scope: SCOPE.TAB`, `kind: DEPENDENCY_KIND.OPTIONAL`). The packages read their own lists by name where a value repeats: the Auth statuses, the key purposes, usages and sources of Crypto, the modes, partitions, connections and relay statuses of the Hub, the HTTP methods of Network, the settle outcomes of the Queue, the statuses, transports, frames, presence, socket operations and close codes of Realtime, the backend kinds, strengths, eviction policies, operation kinds, request operations and IndexedDB modes of Storage, the change operations and states of Sync, and the ICU syntax, argument types and number styles of Translation. Core, Global State and Translation name the DOM events and the separators that repeat. The values did not change.
- **Breaking (`@webkrnl/storage`, C-06):** `TransactionSettledError` takes `(kind, id)` and writes the message itself. The message was repeated in five backends.
- Changed (`@webkrnl/design-system`, C-06 and CC-09): the checks of the appearance preferences use the validators of the schema file (`isColorSchemePreference` and the others) in place of copies of the value lists. The font scale range is a constant.
- Added (`@webkrnl/core`, CC-09 item 3.7): `TTextDirection`, `isTextDirection` and `TEXT_DIRECTION`, one text direction for the platform.
- **Breaking (`@webkrnl/design-system` and `@webkrnl/translation`, CC-09 item 3.7):** `TTextDirection` and `isTextDirection` moved to `@webkrnl/core`. The two packages no longer export them. The values did not change.
- Documented (CC-09 section 2): each derived state field (`persistent` and `encryption` of Storage, `chain` and `direction` of Translation, `status` of Global State, `collecting` of Analytics) says in its TSDoc what it is derived from and what writes it. A new test checks that `IGlobalStateData.status` equals `derivePlatformStatus` after every change.
- Changed (C-14, module folders): every runtime file with a descriptive name is now a module folder with role names, an `index.ts` and an `EXAMPLES.md` (for example `storage/src/coordinator/coordinator.ts`, `crypto/src/keys/keys.ts`, `hub/src/page/page.ts`). Where the file was the main file of its folder, it was renamed: `notification.ts`, `create.ts`, `idb.ts`, `webstorage.ts`, `socket/socket.ts`. The files of `core/src/shared` carry the folder prefix (`shared.utils.ts`). The package entry points did not change. Their files moved: the `./worker` entries of Core, Crypto, Storage and Translation, `@webkrnl/realtime/conformance`, and the `create-webkrnl` bin (`src/cli/cli.ts`). **Breaking** only for code that imports a file inside a package, past its exports.
- Added (C-14): `pnpm check:structure` reports a source file whose name is not a role name of its folder.
- Added (M15, boundary types): the data that crosses a port, the wire or storage has `isX`, `assertX` and `createX`. `ValidationError` (a `TypeError`) in `@webkrnl/core` is the error of every `assertX`. Core: `IFingerprint`, `IFingerprintTrail`, `IPacketEnvelope` (validators; the constructors were there) and `IPersistedState` (`createPersistedState`). Analytics: `IAnalyticsEvent`, `IAnalyticsBatch`, `IHistogramSummary`. Auth: `IAuthUser`, `IAuthSession`, `IAuthChanged`. Consent: `IConsentRecord`. Crypto: `IKeysChanged`, `IKeyMaterial`, `IKeyRecord`. Hub: `IWindowCookie`, and `assertHubMessage`. Logger: `ILogEntry`, `ITraceRecord`. Network: `ICacheEntry`. Queue: `IDeadLetter`. Realtime: `IFrame`, `IRealtimeMessage`, `IConnectionChanged`. Settings: `ISettingRecord`. Storage: `IStorageEnvelope`, `IStorageChange`, `ICanonicalKeySegments`, `IReadResult`, `IListResult`, `ICorruptEntry`, `IDBRecord`, `IManifestEntry`, `ICacheIndexEntry`. Sync: `IChange`, `IRemoteChange`. Translation: `IMessageCatalog`, `ICompileRequest`, `ILocaleChange`, `IMissingKey`.
- Changed (`@webkrnl/core`, M15, all code throws typed errors): the 20 bare `Error`s of `core` are now typed errors with the same messages. New classes: `UnitDefinitionError` (unit ids, duplicate units, a centralized subsystem that requires a featurized one), `UnknownUnitError`, `CentralizedDestroyError`, `UnitContextError` (an undeclared dependency, a sibling or a processor that does not exist), `ProcessorDefinitionError`, `ProcessorNotRunningError`, `DuplicateCorrelationError`, `NoHandlerError` and `TestUnitNotRunningError` (`@webkrnl/core/testing`). Each extends `Error`, so `catch` code still works.
- Documented (M15): every function and method that can throw has a `@throws` tag, internal helpers included.
- Changed (`@webkrnl/logger`, CC-01): `sanitize` prints `[Function name]` for every function that has a name, also when the language took the name from the property key. `{ retry: () => {} }` now prints `[Function retry]`, not `[Function]`. A function with an empty name prints `[Function]`.

### Conventions across the packages (2026-12-17, CC-21)

Each package is split into role files, its types use the `I` and `T` prefixes, its barrel uses named exports, and its I/O is in `*.io.ts`. **Breaking (types):** every renamed type keeps no alias with the old name.

- `@webkrnl/auth`: 15 types renamed (`IAuthControl`, `IAuthOptions`, `TAuthStatus`, ...); `AuthNotSignedInError` and `AuthElevationUnavailableError` replace bare `Error`s in `elevate`; timers, the Web Lock and the default `fetch` in `auth.io.ts`.

- `@webkrnl/consent`: 5 types renamed (`IConsentControl`, `IConsentRecord`, `TConsentChange`, ...); `ConsentCategoryError` (a `RangeError`) for unknown categories; no I/O of its own.

- `@webkrnl/create`: 3 types renamed (`TTemplate`, `IScaffoldOptions`, `IScaffoldResult`); `ScaffoldError` and `CreateUsageError` replace seven bare `Error`s; the file-system calls in `create.io.ts`; imports keep the `.ts` extension, because Node runs the CLI directly.

- `@webkrnl/crypto`: 13 types renamed (`ICryptoControl`, `TKeyPurpose`, `IKeyRecord`, ...); `CryptoFormatError`, `KeyStoreClosedError`, `KeyMaterialError` and `CryptoProcessorError` replace eight bare `Error`s; the key database and the key URL in `crypto.io.ts`.

- `@webkrnl/design-system`: 12 types renamed (`IDesignSystemControl`, `IAppearancePreferences`, `IResolvedTheme`, ...); `DesignTokenError` and `AppearanceValueError` (both `RangeError`s) and `DesignSystemNotRunningError`; the browser defaults in `design-system.io.ts`.

- `@webkrnl/global-state`: 18 types renamed (`IGlobalStateControl`, `TPlatformStatus`, `ITabCounter`, ...); no thrown errors; the browser environment, Web Locks, channels, page events, `sessionStorage` and timers in `global-state.io.ts` (`createBrowserEnvironment` moved there and stays public); `DEFAULT_TAB_COUNT_INTERVAL_MS`.

- `@webkrnl/hub`: 21 types renamed (`IWindowClient`, `IHubLink`, `THubPartition`, ...); `HubClientClosedError`, `HubScopeError` (a `TypeError`) and `HubConfigError` (a `RangeError`); `cookie.ts` and `link.ts` merged into `hub.io.ts`, with the timers of the client. Exception to C-09: `hubMain` in `page.ts` stays one self-contained function, because `renderHubPage` writes its source into the hub page.

- `@webkrnl/logger`: 14 types renamed (`ILoggerControl`, `ILogEntry`, `ISanitizeOptions`, ...); no thrown errors and no I/O of its own (the sinks are passed in).

- `@webkrnl/network`: 18 types renamed (`INetworkControl`, `IRequestConfig`, `THttpMethod`, ...); the typed errors already existed and moved to `network.error.ts` (from `errors.ts`); `fetch`, the timers and the online state of the browser in `network.io.ts`.

- `@webkrnl/notification`: 14 types renamed (`INotificationControl`, `ISubscriptionOptions`, `TCircuitStatus`, ...); the typed errors already existed; no I/O of its own.

- `@webkrnl/platform`: 3 types renamed (`IPlatform`, `IPlatformOptions`, `IPlatformControls`); `PlatformUnitIdError` (a `RangeError`) for an app unit with the id of a subsystem; the IndexedDB check in `platform.io.ts`.

- `@webkrnl/queue`: 13 types renamed (`IQueueControl`, `IDeadLetter`, `TRejectionReason`, ...); the typed errors already existed; the retry timer in `queue.io.ts`.

- `@webkrnl/realtime`: 30 types renamed (`IRealtimeControl`, `TSocketFactory`, `IConformanceOptions`, ...); the root and `socket/` have their own role files; `SocketOperationError` replaces a bare `Error`; timers in `realtime.io.ts`, the WebSocket and the heartbeat timers in `socket/socket.io.ts`. Exception to C-09: `conformance.ts` (the entry `@webkrnl/realtime/conformance`, a tool for server teams) stays whole.

- `@webkrnl/settings`: 10 types renamed (`ISettingsControl`, `ISettingDefinition`, `TSettingValue`, ...); `SettingValueError` (a `RangeError`) replaces three bare `RangeError`s; no I/O of its own.

- `@webkrnl/sync`: 22 types renamed (`ISyncControl`, `IChange`, `TChangeState`, ...); `SyncNetworkUnavailableError` replaces a bare `Error`; the Web Lock, the timers and the browser state in `sync.io.ts`.

- `@webkrnl/translation`: 24 types renamed (`ITranslationControl`, `IMessageCatalog`, `TMessageNode`, ...); `CatalogFetchError`, `LocaleTagError` (a `RangeError`) and `TranslationNotRunningError` replace bare errors; the browser languages, `fetch` and the start timer in `translation.io.ts`.

- `@webkrnl/vue`: 2 types renamed (`IWebKrnlPluginOptions`, `ITranslationLike`); `WebKrnlNotInstalledError` replaces a bare `Error`; no I/O of its own.

- `@webkrnl/storage`: 67 types renamed in the root and the five backends (`IStorageControl`, `ICollectionDefinition`, `TStorageRequest`, ...); ten typed errors replace about 45 bare `Error`s (`BackendNotReadyError`, `TransactionSettledError`, `CanonicalKeyError`, `StorageSetupError`, ...); `util.ts` is `storage.utils.ts` and `cache.util.ts` is `cache.utils.ts`. The I/O moved to `storage.io.ts` and to one `*.io.ts` file for each backend (`idb.utils.ts` is now `idb.io.ts`).

- `@webkrnl/core`: the timers, microtasks, the history check and the core count moved to `shared/io.ts` and `processor/processor.io.ts`. No public name changed.
- Ten packages moved their last I/O globals to their `*.io.ts` file (`analytics`, `auth`, `crypto`, `global-state`, `hub`, `network`, `platform`, `realtime`, `sync`, `translation`).
- Lint: ESLint now rejects, in `packages/*/src`, an `enum`, a default export, `export let`, `export *` below the first folder level, and I/O globals, Node built-ins or JSON imports outside an I/O file.

- Value lists (CC-08): 61 lists in 15 packages are frozen tuples with a derived type and a public validator (`isAuthStatus`, `isHttpMethod`, `isBackendKind`, `isTextDirection`, ...). 34 inline unions got public type names (`TTextDirection`, `TDensity`, `TWindowConnection`, `TDeliveryOutcome`, ...). The accepted values did not change. `TEMPLATES` of `@webkrnl/create` is now frozen. The op kinds of the storage backends are aliases of `TTransactionOpKind`.
- Subsystem, processor and lock ids are constants in the code (CC-08). No value changed.

### `@webkrnl/analytics` follows the conventions (2026-12-17, CC-21)

- **Breaking (types):** `AnalyticsControl`, `AnalyticsData`, `AnalyticsBatch`, `AnalyticsEvent`, `AnalyticsOptions` and `HistogramSummary` are now `IAnalyticsControl`, `IAnalyticsData`, `IAnalyticsBatch`, `IAnalyticsEvent`, `IAnalyticsOptions` and `IHistogramSummary`.
- `createAnalytics` throws `AnalyticsOptionsError` (a `RangeError`). A failed send gives `AnalyticsSendError`.
- Added: `isAnalyticsEvent`, `isAnalyticsBatch`, `assertAnalyticsOptions`, `createBatch`, the `DEFAULT_*` constants and `EMPTY_HISTOGRAM_SUMMARY`. Batches read back from Storage are checked before they are sent.
- The code is split into role files, and all I/O is in `analytics.io.ts`.

### Structure of `core` (2026-12-17, CC-34)

- Removed 19 files of `core` that had only comments. Every folder under a `src` has an `EXAMPLES.md`, and the examples sit next to the code they show. New examples for the validators, `toPromiseOutcome`, `deepFreeze`, `watchSignOut`, `DependencyGraph` and `canTransition`.
- New check: `pnpm check:structure` (in `pnpm check`, `pnpm verify` and CI).
- The coverage threshold applies to `unit/unit.ts`. The coverage no longer parses Markdown files.

### CI (2026-12-17)

- CI runs `check:docs` and `check:examples`, and a new job builds every package and runs `release:check` and the JSR dry run.
- A Deno job runs smoke tests (`tests/deno/smoke.deno.ts`).
- Fixed (`core/shared`): `defaultValue('function')` returned a cached function of another caller. `onlyIncludes` returned `false` for an object with only the named keys. `toPromiseOutcome` did not handle built-in errors such as `Error`.

### Green build of the `core` restructure (2026-12-17)

- **Breaking (types):** `@webkrnl/core` renamed its public types with the `I` and `T` prefixes: `View` is now `IView`, `SubsystemDefinition` is `ISubsystemDefinition`, `LogLevel` is `TLogLevel`, `HostKind` is `THostKind`, and so on. Every package uses the new names. No alias keeps the old names.
- **Breaking:** the `const enum` values `Importance`, `LogLevel`, `FailoverTrigger`, `ProcessorJob`, `HostKind`, `TaskPriority`, `SchedulerKind`, `Relation`, `DependencyKind` and `SignOutReason` are gone. Use the plain strings (the `T` types accept them) and the new validators (`isLogLevel`, `isHostKind`, ...).
- Added: `isOneOf` and one validator for each former enum.
- Fixed: `@webkrnl/core/worker` exports `serveProcessor` again. `@webkrnl/core/testing` compiles again.
- Changed: `processor.errors.ts` is `processor.error.ts`. The five `storage` backend barrels use named exports.
- Docs: the `EXAMPLES.md` files use the new names, and the last 22 public members of `core` have TSDoc. The example `consent/gate-analytics` waits for the Queue to be idle, so it no longer fails by chance.
- `pnpm typecheck`, `pnpm lint`, `pnpm format:check`, `pnpm check:docs`, `pnpm check:examples` and `pnpm test:node` pass.

### Documentation and conventions (2026-12-17)

- The old `docs/` is now `old-docs/`. A new `docs/` has the recreated ARCHITECTURE, PLAN, EXAMPLES-FORMAT and WIRE-PROTOCOL, and new files: `README.md`, `getting-started.md`, `contributing.md`, `devlog.md`, `changelog.md` and `project-names.md`.
- `docs/proposals/CHANGE-CATEGORIES.md` lists 32 change items in five levels. `docs/PLAN.md` turns them into milestones M13 to M20.
- ARCHITECTURE §23 records the source conventions. The project skill `.claude/skills/webkrnl-conventions/` holds the full rules.
- Links from package READMEs and source comments now point to `old-docs/proposals/`.
- The owner answered the first review (2026-12-17): all code throws (`@throws`), constants are `as const` tuples (no `const enum`), tests stay in `test/`. CC-02 is now a constructor for controls. CC-12 is suspended and CC-14 is deferred. The change list, the plan and the skill record this.
- Changed: the CI workflow now runs on pushes to `master` (it listed `main`, which does not exist).
- Recorded the decisions on `export *`, validators (`isX` and `assertX`), `*.io.ts`, region markers and module-level `let` in the skill and in the change list.
- Fixed: the root README said that CI was missing. It now describes the workflow.
- Fixed: the README of `@webkrnl/core` listed `zod` as a peer dependency. The package has none.
- Fixed (`@webkrnl/logger`, CC-01): `sanitize` describes a function as `[Function name]` and never writes its source. A name that the language took from the property key gives `[Function]`.
- Fixed: the issue template linked to the old repository `web-subsystem`.

## 0.1.0-rc.2 (2026-10-10)

- Fixed: the `test.api` deprecation of Vitest 5.
- Fixed: `@webkrnl/vue` declares the supported range of `vue-router` as a peer dependency, including version 5.
- Merged the dependency updates (test tooling, TypeScript tooling, Vue, `actions/checkout`, `actions/setup-node`).
- `node scripts/release.ts sync --registry npm` writes the metadata for the npm registry. `node scripts/release.ts sync` writes it back for GitHub Packages.

## 0.1.0-rc.1 (2026-10-10)

- The first release candidate. Every package is at `0.1.0-rc.1`.
- Every package has repository, author and license metadata, and a `publishConfig` for GitHub Packages (scope `@webkrnl`, organization `webkrnl`).
- Every package has a `jsr.json`. `node scripts/jsr.ts` publishes to JSR. The workspace root is private.
- Added just before this release (2026-10-08): the documentation site has three tools, TypeDoc, JSDoc, and API Extractor with API Documenter (`pnpm docs:site`).

## M11: core reorganization and cleanup (2026-10-08)

- `src/` and the dependencies `@js-temporal/polyfill`, `lodash` and `uuid` are gone. `wire.ts` validates without `zod`.
- `docs/WIRE-PROTOCOL.md` shows the schema in Zod, Yup, `@arrirpc/schema` and Joi.
- `@webkrnl/core` has six module folders. `@webkrnl/realtime` has a `socket/` module.
- GitHub issue templates, `CODEOWNERS` and `dependabot.yml` are in `.github/`.

## Milestones M1 to M10 (0.0.2, pre-alpha)

This section lists what the milestones M1 to M10 built.

### M10: platform, adapter, scaffolder, release

- The project is **WebKrnl**, and every package is `@webkrnl/*` (the placeholder was `@platform`).
- `@webkrnl/platform`: `createPlatform` boots a chosen set of subsystems, wired together.
- `@webkrnl/vue`: `useView`, `createWebKrnl`, `usePlatform`, `useUnit`, `useT`, the vue-router route source.
- `@webkrnl/create`: `npm init @webkrnl` writes a Vue or plain TypeScript app with generated tests.
- Page scope ends on a route change: Page-scope subsystems restart as a new page, or handle `pageChange`.
- `pnpm build` (ES modules and declarations in `dist/`), `pnpm release:check`, `pnpm release:version`, `pnpm docs:site` (TypeDoc).
- The whole project is formatted with Prettier, Markdown included.
- Fixed: the kernel stops featurized subsystems before the centralized ones, so a broadcast in delivery does not meet a stopped Notification Center.

### M9: product subsystems

- `@webkrnl/settings`, `@webkrnl/translation` (an ICU MessageFormat subset, compiled in a worker), `@webkrnl/analytics`, `@webkrnl/design-system` (tokens and the theme).
- The tab count in Global State. `src/managers/` is deleted.
- Fixed: persisted state is saved after each change, not only at destroy.

### M8: Global scope

- The Global transport of Realtime, with an outbox, acknowledgements, an HTTP fallback and the Window relay for partitioned browsers.
- `docs/WIRE-PROTOCOL.md`, wire fixtures, and the conformance runner `@webkrnl/realtime/conformance`.
- Every subsystem wipes the data of the signed-in user at sign-out (ARCHITECTURE §5.1).

### M7: connectivity

- `@webkrnl/network`, `@webkrnl/auth`, `@webkrnl/sync` (an outbox with idempotency keys), `@webkrnl/realtime`.

### M6: data

- `@webkrnl/crypto` (non-extractable keys), `@webkrnl/storage` (a coordinator in a shared worker, IndexedDB, OPFS, Cache, Web Storage, memory).

### M5: Window scope

- `@webkrnl/hub`: the hub page on the apex domain, the client and the Window transport.

### M1 to M4: the kernel and the first subsystems

- `@webkrnl/core`: units, the lifecycle, dependencies, packets with fingerprints, scopes, processors on shared, dedicated and virtual hosts, the wire protocol.
- `@webkrnl/global-state`, `@webkrnl/queue`, `@webkrnl/notification`, `@webkrnl/logger`, `@webkrnl/consent`.
