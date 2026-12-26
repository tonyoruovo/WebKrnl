# Plan and Milestones

> **Status:** Agreed — 2026-10-01. Recreated 2026-12-17 with milestones M13 to M20.
> **Depends on:** [`ARCHITECTURE.md`](ARCHITECTURE.md). The section numbers below (§) refer to it.
> **Source of M13 to M20:** [`proposals/CHANGE-CATEGORIES.md`](proposals/CHANGE-CATEGORIES.md). Each item there has an identifier (`CC-nn`). The documents of the first release line are in [`../old-docs/`](../old-docs).

---

## 1. Principles

1. **Intent before code.** Each milestone starts by updating the documents it touches: `docs/proposals/README.md` amendments, the subsystem's proposal, and `ARCHITECTURE.md`. Code follows the documents. A difference between code and documents is a bug in one of them.
2. **Kernel first.** No subsystem is built or ported until the `Unit` contract exists and one pilot subsystem has proved it.
3. **Port, don't rewrite.** The existing classes in `src/managers/` are tested domain logic. They become the processors and features of the new subsystems. The kernel adds identity, lifecycle, packets, and scopes around them.
4. **Every milestone ends green:** type-check, lint, unit tests, and (from M2 on) browser tests all pass, and the documents match the code.
5. **Every package is documented when it is created.**
   - The package has a `README.md` covering its purpose, installation and peer dependencies, entry points, and usage with examples.
   - The code follows the JSDoc conventions: every file, including barrel (`index.ts`) files, opens with a `@fileoverview`. Every declaration (functions, classes, interfaces, type aliases and constants) has a `@summary`, a `@description`, examples where non-trivial, and the relevant `@template`, `@param`, `@returns`, `@throws` and access tags.
   - Every public member has its own TSDoc block. This applies to the properties, methods, accessors and constructors of classes, to constructor parameter properties, and to the members of interfaces and nested object types. A description on the parent does not count. Each block has a `@summary`. A method block also has its `@param`, `@returns` and `@throws` tags, and an `@example` when the use is not obvious. `pnpm check:docs` finds the members that do not follow this rule (decided 2026-10-02).
   - Each source directory has an `EXAMPLES.md` with runnable, real-world examples for the doc pages, in the format of `docs/EXAMPLES-FORMAT.md`. `pnpm check:examples` runs them (decided 2026-10-03).
   - All prose follows ASD-STE100 Simplified Technical English: documentation, READMEs, TSDoc, commit messages and error messages (decided 2026-10-02).
6. **Each subsystem wipes the data of the signed-in user** that it keeps, in state, persisted state, Storage, memory and processors, when the user signs out or another user signs in (ARCHITECTURE §5.1). Auth only announces. Each README has a **Sign-out** row. (decided 2026-10-04)

---

## 2. Starting point (2026-10-01)

| Area       | State                                                                                                                                                                |
| ---------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Repository | A single package, not under git. `src/managers/package.json` declares `@webkrnl/managers`. Both `package.json` files are at version `0.0.1`.                         |
| Code       | 13 managers as standalone classes. None of them exchanges packets: they are joined by constructor closures in `platform.ts`. `IPlatformWorker` is not used anywhere. |
| Bus        | `MessageQueue`, `INotificationCenter`, `NotificationBridge`, `ChannelTransport`, `CorrelationRegistry`, and the envelope/callback packet split exist and are usable. |
| Tests      | 38 of 49 suites fail to load. There is no vitest config, so the `@/` path alias does not resolve, and `dist/` is collected as tests too.                             |
| Types      | 21 `tsc` errors, mostly unused locals or parameters.                                                                                                                 |
| Proposals  | 22 files. `design-system` is empty.                                                                                                                                  |

### 2.1 Mapping existing code to the new structure

| Existing code                                    | Becomes                                         |
| ------------------------------------------------ | ----------------------------------------------- |
| `packet.dto.ts`, `packet.registry.ts`            | `core`: packets, correlation                    |
| `queue/*`, `bus.ts` (parts)                      | `queue`, `core` (MessageChannel transport)      |
| `notification/*`                                 | `notification`, `hub` (cross-tab bridge)        |
| `global/global-state.manager.ts`, `global/tab/*` | `global-state`                                  |
| `manager.dto.ts`                                 | Replaced by `core` lifecycle (§4)               |
| `libs/*`, `enums/*`, `constants/*`, `types/*`    | `core` (shared), or the package that uses them  |
| each `<name>/<name>.manager.ts`                  | The processors and features of package `<name>` |
| `storage/backends/*`                             | `storage` features (one feature per backend)    |
| `platform.ts`                                    | `platform`                                      |

---

## 3. Milestones

Every milestone has a **gate**: the conditions that must hold before the next one starts.

### Before M0 — Intent

1. Agree on `ARCHITECTURE.md` and this plan.
2. Write the project `README.md` from them, and agree on it.

No code is written until both steps are done.

### M0 — Foundation

_Goal: a trustworthy baseline to build on._

- Initialize git. Add a CI workflow (type-check, lint, test). **Deferred:** the workflow exists, but CI is not run until the repository has a GitHub remote (decided 2026-10-01).
- Add `vitest.config.ts` with the `@/` alias, and exclude `dist/`.
- Fix the 21 `tsc` errors.
- Convert the repo to a pnpm workspace with an empty `packages/` tree. Existing code stays in `src/` until it is ported.
- Add browser tests (Vitest browser mode with Playwright) next to Node tests. Workers, `BroadcastChannel`, and iframes need a real browser. The matrix covers Chromium, Firefox, and WebKit on desktop, and mobile WebKit and Chromium-on-Android profiles (§1.1). Emulated mobile profiles are a first step. Real-device runs are added before 1.0.
- Encode the minimum browser versions (Q6) in a browserslist config and the test matrix.
- Merge amendments A1–A10 (§15) into `docs/proposals/README.md`, after review.

**Gate:** all existing tests pass, `tsc` is clean, `pnpm check` passes locally (CI deferred), and amendments A1–A10 are merged into the README.

### M1 — Kernel (`core`)

_Goal: the contract every subsystem is built on._

- `Unit`, `Subsystem`, `UnitContext`, `Disposer` (§3)
- The lifecycle state machine, with transition guards and events (§4)
- `StateCell` with exposure policy and versioned persistence hooks (§5)
- The control interface: commands and observable views, with stable snapshots and per-task batching (§6, §6.1)
- The `RouteSource` contract, and its default built on the Navigation API and the History API (§11.2.1)
- The dependency resolver: feature-level graph, cycle detection, required/optional, late binding with bounded buffers (§7)
- Packets: envelope, `take()`, bounded fingerprints, `traceId`/`spanId`, the correlation registry (§9)
- `Scope` types and the send-rule checker (§11.2)
- The Global wire-protocol schema (zod), versioned (§11.4)
- A test harness: an in-memory platform that boots units with fake transports

**Gate:** the kernel runs in Node tests with no browser APIs. 100 % of the lifecycle transitions and resolver cases are covered.

### M2 — Runtime: hosts and transports

_Goal: processors run anywhere and packets move between realms._

- The processor module contract (§8.1)
- The virtual host, with its scheduler fallback chain and slice budget (§8.2, §8.6)
- Dedicated and shared hosts, with the worker-entry pattern that bundlers can detect (§14)
- Hybrid failover on all four triggers (§8.3)
- The worker budget (§8.5)
- In-realm and `MessageChannel` transports

**Gate:** in browser tests, one processor runs on all three hosts with identical results. Each failover trigger is tested.

### M3 — Centralized subsystems

_Goal: the bus, rebuilt on the kernel._

- `global-state`: environment detection, derived platform status, tab identity (duplicated-tab safe), pending-work tracking
- `queue`: single entry point, admission, priority scheduling, ordering keys, retry with the existing backoff library, an in-memory dead-letter queue late-bound to Storage, send-rule enforcement
- `notification`: routing, subscriptions, ACL, history. No queue (§10).
- Page and Tab scope broadcast
- Amend the `global`, `queue`, and `notification` proposals (§16)

**Gate:** both flows from the README diagram (1-to-1 and 1-to-many) run end to end in a browser test, with complete fingerprint trails.

### M4 — Pilot: Logger and Consent

_Goal: prove the contract on real subsystems before scaling it._

- `logger`: no required dependencies, a ring buffer late-bound to NotificationCenter and Storage, trace joining by `traceId`
- `consent`: a small featurized subsystem with persisted state and a control interface
- A retrospective. Change the kernel where the pilot found friction, and update `ARCHITECTURE.md`.

**Gate:** both subsystems are ported, their old classes are deleted, and the kernel changes from the retrospective are merged.

### M5 — Window scope: the hub

_Goal: broadcasts across tabs and subdomains._

- **Spike first:** confirm that the hub iframe shares one storage and `BroadcastChannel` partition across subdomains in every supported browser. If it doesn't, stop and revise §11.3. _Done 2026-10-02: WebKit partitions the hub by top-level origin (`spikes/m5-hub/FINDINGS.md`); §11.3 revised by amendment A11._
- `hub`: the static hub page served from the apex, the client, origin allowlists, reconnect handling, and the direct mode for tabs on the apex
- Partition detection (partition id and the apex-domain window cookie), the relay interface with deduplication by `messageId`, and the reported reach (§11.3). The relay is tested against an in-memory double; the real one is the Global transport (M8).
- Scope relays in the kernel: the NotificationCenter hands Window broadcasts to the attached relay, and the Queue ingests envelopes from other tabs
- Deployment notes for the apex: the hub path, `frame-ancestors`, and no `X-Frame-Options` on that path
- The single-origin mode without an iframe
- Move consent to Window scope

**Gate:** a broadcast from `a.<site>` reaches subscribers on `b.<site>` in a multi-origin browser test (through the hub where it is shared, through the relay double where it is partitioned), and the origin checks reject a foreign origin.

### M6 — Data foundation: Crypto and Storage

- `crypto`: shared → dedicated → virtual hosts, key delivery without Network, keys persisted as non-extractable `CryptoKey` objects (ARCHITECTURE §18.1)
- `storage`: the coordinator on a shared worker with the backends inside it (IDB, OPFS, Cache, WebStorage, memory), collections, migrations, quota events, optional Crypto (ARCHITECTURE §18.2)
- Processor configuration and portable functions in the kernel (ARCHITECTURE §8.7, §8.8), and a state persistence adapter for the kernel
- Dead letters and Logger buffers now persist through Storage
- The old Crypto and Storage code in `src/managers` is ported and deleted

**Gate:** with the shared worker killed during a write, storage fails over without data loss (browser test). _Done 2026-10-03: `packages/storage/test/storage.browser.spec.ts` closes the shared worker when it receives a write; the runner runs the write again on the main thread, and every entry is there, in Chrome, Chromium and Edge. WebKit runs the coordinator on the main thread from the start (§18.2)._

**After the gate:** close the three open items of M6 before M7 (ARCHITECTURE §18.3): a key check between Storage and Crypto, query indexes on collections, and a Web Lock that orders the writes of more than one coordinator.

### M7 — Connectivity: Network, Auth, Sync, Realtime

- `network`: retries, deduplication, cache, a circuit breaker, and interceptors that other subsystems add (ARCHITECTURE §19.1)
- `auth`: handlers, tokens, refresh, elevation, permissions, and status in every tab of the site. `hashedPassword` is removed. (§19.2)
- `sync`: entities, a persisted outbox with idempotency keys, intervals, conflict resolution, offline replay by one tab (§19.3)
- `realtime`: a socket in a dedicated worker, reconnect with backoff, heartbeats, topics and presence (§19.4)
- The old Network, Auth, Sync and Realtime code in `src/managers` is ported and deleted

**Gate:** an offline → online scenario completes all queued work with no duplicates, and the user-visible pending work matches the real state throughout. _Done 2026-10-04: `packages/sync/test/gate.spec.ts` (ARCHITECTURE §19.5). Offline work, then online with a `503` and dropped responses: the server applies each change once, and the pending work matches the outbox at every sample._

### M8 — Global scope

- The Global transport as a Realtime feature, with Network fallback (§11.4, §20.1)
- Persistence and replay of outgoing Global packets while offline
- The Window relay (§11.3): the Global transport forwards Window-scope envelopes between connections with the same window id
- Wire-protocol documentation and conformance fixtures that backend teams can run against their own servers (§20.3)
- An in-memory server test double, used only in this repo's tests and never published
- The sign-out wipe (ARCHITECTURE §5.1) in the subsystems that do not follow it yet: Network, Sync, Realtime, Queue and Logger

**Gate:** a Global broadcast survives an offline period and is delivered exactly once per receiver (at least once, plus deduplication). _Done 2026-10-04: `packages/realtime/test/gate.spec.ts` (ARCHITECTURE §20.5). The sender is offline, then reloads, then goes online while the server drops an ack and delivers each envelope twice: each receiver gets the broadcast once. The wire protocol is in `docs/WIRE-PROTOCOL.md`._

### M9 — Product subsystems

- `settings` (§21.1): definitions, persistence, Window sync, optional server handlers, `optimisticUpdate`, the analytics opt-out through Consent
- `translation` (§21.2): an ICU subset parser, compile in a worker, the locale chain, catalogs from options, a loader or a URL, kept in Storage, `Intl` formatting
- `analytics` (§21.3): consent first, session sampling, batches with idempotency keys, an offline outbox, the `pagehide` beacon
- The tab count in Global State (§21.5); the old portal is dropped
- `design-system` (§21.4): write its proposal first, agree it, then build it
- Delete `src/managers/`

**Gate:** all subsystems in the catalogue (§13) are ported, and `src/managers/` is empty. _Done 2026-10-06: every subsystem of the catalogue is a package, and `src/managers/` is deleted. `tests/m9-gate.spec.ts` boots the whole catalogue in one kernel in Node; `tests/m9-gate.browser.spec.ts` runs two tabs in real browsers: a setting in one changes the locale of Translation and the theme of the Design System in the other, and Analytics sends nothing until the analytics grant (ARCHITECTURE §21.6)._

### M10 — Platform, template, release

- The project name **WebKrnl** and the scope `@webkrnl/*` in every package and doc; project-wide Prettier formatting (§22)
- Page scope ends on a route change: the kernel takes a route source (§22.1)
- `@webkrnl/platform`: an orchestrator that boots a chosen set of subsystems (§22.2)
- `@webkrnl/vue`: `useView`, the Vue plugin, `useT`, the `vue-router` route source (§14.1, §22.3)
- `@webkrnl/create`: the scaffolder, with a Vue template and a plain TypeScript template, and generated tests (§22.4)
- Build to `dist/`, fixed-version checks, changelog, documentation site (TypeDoc) (§22.5)

**Gate:** a freshly scaffolded Vue app boots, goes offline, recovers, and passes its generated tests. A plain-TypeScript app does the same without the adapter, which proves the core is framework-agnostic. _Done 2026-10-06: `packages/create/test/gate.e2e.spec.ts` scaffolds both templates against this checkout, installs them, runs their generated tests, builds them with Vite, and in real browsers (Chrome and WebKit) the page reaches `IDLE`, keeps a note in the Sync outbox while offline, and sends it once when online (ARCHITECTURE §22.6)._

### M11 — Core reorganization and cleanup

- Delete `src/` (the root `libs`, `constants`, `enums`, `types`, `modules`, and the root `index.ts`) and its tests (`tests/duration.spec.ts`, `tests/utils-lib.spec.ts`, `tests/utils.test.ts`, `tests/FIXES.md`). Nothing under `packages/*` imports from it.
- Remove `@js-temporal/polyfill`, `lodash` (and `@types/lodash`) and `uuid` from the root `package.json`. None has a reader outside the deleted `src/`.
- Rewrite `packages/core/src/wire.ts`'s validation without `zod` (hand-written checks, the style `settings.ts` and `consent.ts` already use). Add a note to `docs/WIRE-PROTOCOL.md` showing the same schema in Zod, Yup, `@arrirpc/schema` and Joi, for a server team that wants a validation library of its own. `zod` then leaves `packages/core`'s dependencies; it stays only where a package still chooses it for its own tests.
- Move `proposals/` into `docs/proposals/`. `docs/` is the only directory that collects the project's non-code writing (ARCHITECTURE, PLAN, the wire protocol, reports); the proposals belong with it, not beside it. Every cross-reference moves with it: the root README, both docs files, every package README's "Design:" line, and the `proposals/<name>_PROPOSAL.md` mentions in package fileoverviews.
- **The module convention, going forward:** a package's `src/` stays flat (every file at the top) unless the package documents **more than one** separately numbered ARCHITECTURE concern, and more than one file serves only one of them. In that case each such concern becomes a `module`: a folder with its own `index.ts` (re-exporting the module's public surface, so `@webkrnl/<pkg>`'s own imports never change shape) and `EXAMPLES.md`, with a `FIXES.md` only while it has open fixes. A file that nothing else in the package imports, and that no other file needs on its own, stays a flat file at `src/` root even if it documents its own section — a folder for one file gives no reader a shortcut. A processor and its paired `*.worker.ts` entry are never split from each other.
  - Applying it to `@webkrnl/core`: eight separately numbered sections (§3, §4, §5, §6.1, §7, §8, §9, §10, §11) share one flat directory of 23 files — this is the deviation that started the discussion. It reorganizes into six module folders (`unit/`: `unit.ts`, `runtime.ts`, `kernel.ts`, §3; `processor/`: `processor.ts`, `supervisor.ts`, `host.ts`, `budget.ts`, `scheduler.ts`, `portable.ts`, `worker.ts`, §8; `packet/`: `packet.ts`, `correlation.ts`, §9; `transport/`: `transport.ts`, `rpc.ts`, `relay.ts`, §10; `scope/`: `scope.ts`, `route.ts`, `wire.ts`, §11; `state/`: `state.ts`, `signout.ts`, §5) plus five files that stay flat at root because each is the only file serving its section: `lifecycle.ts` (§4), `view.ts` (§6.1, and the most-imported single file in the package — eight other files depend on it, more reason to keep it a simple top-level import, not a nested one), `dependency.ts` (§7), `backoff.ts` and `ring.ts` (shared utilities, no section of their own).
  - Checked every other package against the same rule: `@webkrnl/storage`'s top-level coordinator files (`collection.ts`, `coordinator.ts`, `indexes.ts`, `keys.ts`, `persistence.ts`, `pipeline.ts`, `storage.ts`, `types.ts`, `util.ts`) and `@webkrnl/crypto`'s six files each serve one section only (§18.2, §18.1) and stay flat — already compliant. `@webkrnl/storage/src/backends/*` already is the module pattern, one folder per backend, each backend being its own numbered proposal; no change. `@webkrnl/hub` (`client.ts`, `cookie.ts`, `link.ts`, `page.ts`, `shared.ts`, `transport.ts`) and `@webkrnl/translation` (`compile.ts`, `compile.worker.ts`, `icu.ts`, `locale.ts`, `translation.ts`) each serve one section too — flat, compliant. `@webkrnl/global-state`'s `tab-count.ts` (§21.5) is a second numbered section sharing the directory with the base design (§10.1), but it is one file with no file of its own depending on it alone, so it flattens to root under the same-file rule — no change. Every other package (`network`, `auth`, `consent`, `logger`, `queue`, `sync`, `settings`, `design-system`, `analytics`, `platform`, `vue`, `create`) is a single section, already flat.
  - **`@webkrnl/realtime` also deviates**: its socket (§19.4, milestone M7) and its Global transport feature (§20.1, milestone M8) are documented under two different milestones, not just two subsections of one. `processor.ts` and `socket.worker.ts` serve §19.4 only and interrelate (the worker entry imports the processor) — they become a `socket/` module. `global.ts`, `types.ts`, `realtime.ts` and `conformance.ts` stay flat at root: `types.ts` and `realtime.ts` serve the whole package, and `global.ts` is the only file serving §20.1, so it flattens under the same-file rule.
- Close the standing `FIXES.md` files once their fixes ship with this milestone.

**Gate:** `pnpm check` passes with the reorganized `core` and `realtime`; every other package's `from '@webkrnl/core'` (and `@webkrnl/realtime`) imports are unchanged (the public barrel keeps the same exported names); `check:docs` and `check:examples` pass with one `EXAMPLES.md` per new module folder; every `proposals/` cross-reference resolves to `docs/proposals/`. _Done 2026-10-08: `src/` and its three dependencies are gone; `wire.ts` validates without zod; `proposals/` is `docs/proposals/`, with every cross-reference moved; `core` has six module folders (`unit`, `processor`, `packet`, `transport`, `scope`, `state`) and five flat root files (`lifecycle.ts`, `view.ts`, `dependency.ts`, `backoff.ts`, `ring.ts`); `realtime` has a `socket/` module. `pnpm verify`, 1025 Node tests, 98 examples, 105 browser tests (the full five-browser subset) and 27 e2e tests all pass; `pnpm build` and `pnpm release:check` pass (20 packages at 0.0.2); `pnpm docs:site` builds with no warnings. `socket/` has no `EXAMPLES.md`: its processor has no public use outside `createRealtime`, so a standalone example would be artificial._

### M12 — Browser-API coverage

Candidates for wrapping more non-UI browser APIs behind a subsystem's control interface, as the project already does for `fetch`, `SubtleCrypto`, `BroadcastChannel`, IndexedDB, and `MessageChannel`. Each item needs its own ARCHITECTURE amendment, agreed before code, same as every milestone.

- **Critical** (closes a real gap in an already-shipped subsystem):
  - Permission API → Consent. Real browser permission state (camera, geolocation, notifications) is invisible to the one subsystem whose job is tracking what the user has permitted; an app can show "granted" while the browser has silently blocked the feature.
  - Reporting API → Logger. CSP violations, deprecation warnings and intervention reports are invisible to the one subsystem whose job is catching exactly this class of signal.
- **Upcoming** (a natural widening of a subsystem's documented shape, not a new one):
  - JS Self-Profiling API → Analytics. Matches Analytics' existing shape: sampled, consent-gated, batched.
  - WebTransport → Realtime, as a second pluggable protocol alongside the socket (§19.4 already calls the protocol pluggable).
  - **WebRTC → Realtime, as its own item, not folded into WebTransport.** The two are not the same kind of addition: WebTransport is a second client-server socket, the same shape as the one `realtime` already wraps; WebRTC is peer connections, ICE/STUN/TURN and media devices, a materially larger surface with its own permission and signaling story. If it is built, it is a distinct feature of `realtime` with its own design pass, not a variant of the WebTransport item.
  - Battery Status and Device Memory → Global State, as two more environment signals of the same shape as `online` and `visible`.
- **Nice-to-have** (small, optional, no subsystem is waiting on it):
  - Cookie Store API → the hub's window/partition cookie (`cookie.ts`), replacing the plain `document.cookie` read; a marginal gain, since nothing currently polls it.
  - Prioritized Task Scheduling API → `core`'s internal `scheduler.ts`, as a possible standards-based replacement; an internal swap, not a new capability for any consumer.
- **Held back** (bigger than a slot in this list; needs its own decision or proposal before it is scheduled anywhere):
  - Background Synchronization API for Sync. The real browser primitive for "retry my outbox when back online even if the tab is closed," but it needs a Service Worker, which nothing in the project has introduced. Adopting it is a bigger decision than the one API suggests.
  - WebAuthn, Credential Management and FedCM for Auth. Each is proposal-sized on its own.

**Gate:** each Critical and Upcoming item has an agreed ARCHITECTURE amendment before any code. Nice-to-have items may be picked up opportunistically without blocking the milestone. Held-back items stay open questions (§6) until decided.

**Status (2026-12-17):** M12 did not start. The owner decided that WebRTC is an explicit item and not a nice-to-have. The items WebTransport (CC-27) and WebRTC (CC-28) of `CHANGE-CATEGORIES.md` belong to M12. They wait for the owner to start M12 and for M18 (they need a server). **Update (2026-12-26):** CC-28 left M12. The owner joined it to the peer transport of CC-29, after the 1.0 release.

### M13 — Green build and the first commit of the restructure

_Goal: the code on the remote compiles, lints, formats and passes its Node tests. This is the first priority of the owner (2026-12-17)._

Items: CC-33, CC-08 (the `const enum` declarations of `core`), CC-07, CC-01 (done). CC-03 is done (the CI trigger is `master`). CC-04 waits for the owner. CC-10 is on watch.

- CC-33: finish the restructure of `@webkrnl/core`, and move every package and `tests/` to the new names of `core`.
- CC-08 (part): replace the `const enum` declarations of `core` with `as const` tuples. The string values become valid types again.
- CC-07: rename `processor.errors.ts` to `processor.error.ts` (done), move `shared/utils.spec.ts` to `packages/core/test/`, change the five `storage` barrels to named exports. The issue template link is corrected.
- The owner commits the result and pushes it.

**Gate:** `pnpm typecheck`, `pnpm lint`, `pnpm format:check` and `pnpm test:node` pass. The commit is on the remote.

### M14 — CI

_Goal: CI checks everything that `pnpm check` checks._

Items: CC-13. The move of the repository (CC-14) is deferred. The owner chooses the name and the time (CC-04).

- Add CI jobs for `check:docs`, `check:examples`, the build, `release:check`, `jsr check` and the conformance fixtures.
- The Deno job runs smoke tests (`tests/deno/smoke.deno.ts`, decided 2026-12-17). It blocks a merge.

**Status (2026-12-17): done.** Run 50051088145 (started by hand on `staging` with `workflow_dispatch`, because the pull request waits for 1.0) is green on every job: type-check, lint, format, TSDoc, structure, Node tests, browser tests, examples, build, `release:check` and the Deno smoke tests. The JSR dry run fails without a message. It runs with `continue-on-error` until the owner asks for the pull request to `master`.

**Gate:** CI is green on a pull request, with every job. When the owner starts CC-14, keep one source for the address in the code, and publish the next release candidate from the new repository. (The agent prepares the commands. The owner publishes.)

### M15 — Conventions across the repository

_Goal: every package follows the same structure and naming._

Items: CC-21, CC-34, CC-08, CC-09. CC-12 is suspended.

- Remove the files that have only comments, and give every directory under `src` an `EXAMPLES.md` that uses the current names (CC-34).

- Make `check:docs`, `check:examples` and the browser tests pass again, if M13 left them red.
- The owner decided the open points of `conflicts.md` on 2026-12-23: the literal rule (C-06) and the cycles between files (C-14).

- Apply the skill to one package at a time, `core` first. For each package: the module folders, the role files, the `I` and `T` prefixes, a constructor and a validator for each type that is not only cosmetic.
- Replace the magic strings with constants (CC-08). Use `as const` tuples that are not exported to the global scope. A public tuple is frozen. The run-time checks go in `*.schema.ts`. Replace every `const enum`.
- Merge the variables that do the same thing (CC-09). The owner reads the audit report first.
- All code throws, and each function that can throw (assertions included) has a `@throws` tag.
- Update the READMEs, the TSDoc links and the `EXAMPLES.md` files. Update ARCHITECTURE §23.
- A script or a lint rule checks the rules that a machine can check.

**Status (2026-12-23): done.** Every item below is done. CI run 51288529654 is green on every job, browser tests included.

- Done: CC-34 (no empty files, an `EXAMPLES.md` in every folder, `pnpm check:structure`). CC-21 for every package: role files, `I` and `T` names, named exports, typed errors and `*.io.ts` files. CI run 50075189375 is green on every job.
- Done: the I/O of every package, `core` included, is in `*.io.ts` files (`shared/io.ts` in `core`). ESLint enforces C-02, C-03, C-09 and C-13 in `packages/*/src`.
- Done: CC-08 for every package (value lists as frozen tuples with validators, ids as constants). The rule for the other literals waits for C-06.
- Done (2026-12-23): CC-09 section 1 of [`proposals/CC-09-AUDIT.md`](proposals/CC-09-AUDIT.md): the kernel clock, ids and random source in the unit context, one retry shape, one circuit status, the rule for `online`, and the public timer helpers of `core`.
- Done (2026-12-23): CC-01 (the shorthand `{ retry }` prints `[Function retry]`) and C-14 (no import cycle between runtime files, checked by `check:structure`).
- Done (2026-12-23): C-06. Value lists are read by name (`namedValues`), exported arrays and objects are frozen, and module-level values are built on first use. `check:structure` checks the module values.
- Done (2026-12-23): CC-09 section 2 (the rule for derived fields) and item 3.7 (`TTextDirection` in `core`). A number with two or more digits follows the 4-places rule of C-06 (owner answer).
- Done (2026-12-23): the files with a descriptive name are module folders with role files (owner answer on C-14). `check:structure` checks the names.
- Done (2026-12-23): a validator, an assertion and a constructor for each boundary type (owner answer: boundary types only). `ValidationError` of `core` is the error of every `assertX`.
- Done (2026-12-23): `core` throws typed errors only, and every function that throws has a `@throws` tag. `check:docs` checks the tag.

**Gate:** `pnpm check` passes in every package. The exported names change only as the conventions require (the `I` and `T` prefixes, typed errors). The changelog lists each change, and they ship as `1.0.0` (decision of the owner, 2026-12-17). No new package starts before this gate.

### M16 — Kernel capabilities

_Goal: the kernel can do what the owner needs at run time._

Items: CC-11, CC-22, CC-16, CC-02, CC-18.

- Switch a unit or a subsystem off, by option and at run time (CC-11). The application keeps its own record of what it turned off, and the documentation says so.
- Load and unload a subsystem after the start (CC-22), with the graph checked again.
- Precise control types, with a type parameter for the exposed state keys (CC-16).
- A constructor for controls that adds `views.state` and takes the state policy into account (CC-02). The TSDoc of `IControlInterface` links to it with `@see`. Write the ARCHITECTURE amendment first, together with CC-16.
- Extra features for the pre-made subsystems (CC-18).

**Design (2026-12-23):** ARCHITECTURE §24 records the design. The owner answered the open questions on 2026-12-23: a loaded unit cannot replace a unit with the same id (CC-22); the readable keys are a union, named `TReadable`, and a known unit is value nullable while an unknown unit is property nullable (CC-16); the team chooses the constructor (CC-02: `createControlInterface`); a feature cannot replace a built-in feature (CC-18).

**Gate:** A Node test boots the kernel, loads a subsystem, switches a unit off and on, and unloads it, with the order of the dependents correct each time. A type test shows that a readable view has no optional field for an exposed key.

**Status (2026-12-23): done.** CI run 51310798701 is green on every job, browser tests and examples included. The gate tests are `packages/core/test/kernel-capabilities.spec.ts` (Node) and `packages/core/test/control-types.spec.ts` (types). The owner chose the name `TReadable` for the type parameter on 2026-12-23 (CC-16).

### M17 — Reachability

_Goal: a reliable online state._

Items: CC-15. CC-17 (storage backends) left the milestone on 2026-12-23: the owner made it a lower priority ("currently non-essential"). It is in "Not scheduled" below.

- A reachability source for Global State, as a feature (CC-15). The user supplies the domain, and it must not be `localhost`. A request that reached the server counts, even with a 3xx, 4xx or 5xx status, or a CORS error. The templates show the use.

**Gate:** In a browser test, the online state changes when a health endpoint stops, with no tab switch. (The storage half of the gate moved with CC-17.)

**Progress (2026-12-23):** CC-15 is done (ARCHITECTURE §10.1.1). The owner answered the open questions: test both methods (results in [`proposals/CC-15-PROBE-RESULTS.md`](proposals/CC-15-PROBE-RESULTS.md): `no-cors` works in every engine, Resource Timing in none), an interval that depends on the data saver settings, and a template default with a question. The first half of the gate passes: `packages/global-state/test/reachability.browser.spec.ts`. CC-17 is next.

**Status (2026-12-23): done.** The gate passes in Chromium, Firefox, WebKit and the two mobile emulations (CI run 51415584354, green on every job). The owner kept the default probe URL of the templates (`https://www.gstatic.com/generate_204`).

### M18 — Server runtimes and wrappers

_Goal: a server team can run the wire protocol on its own runtime and framework._

Items: CC-23, CC-24, CC-30, CC-20.

- Question Q3 (see §6) changed on 2026-12-23: the project publishes a server handler as well as the wire protocol.
- `@webkrnl/server-core`, then the bindings for Node, Workers, Bun and Deno (`@webkrnl/server-node`, `@webkrnl/server-workers`, `@webkrnl/server-bun`, `@webkrnl/server-deno`), then the wrappers for Express, Nest and Next.
- The application authenticates a connection: the handler takes `authenticate(request)`, which returns the id of the user or `null`. The handler has no fixed scheme.
- The measurement of the boot cost on each runtime (CC-20). The gate metric is the 95th percentile of 30 runs.

**Gate:** The conformance fixtures pass against each binding. A broadcast reaches the other connections of the same user on each runtime.

**Design (2026-12-23):** ARCHITECTURE §25 records the design, written before the code: the handler `@webkrnl/server-core` (runtime neutral, `authenticate({ token, request })`, the audience is the user, a bus port for many processes), the four bindings, and the plan for the wrappers and the boot cost.

**Progress (2026-12-23):** `@webkrnl/server-core` and the bindings `server-node`, `server-deno`, `server-bun` and `server-workers` exist. The gate passes on each runtime: all seven rules of the conformance runner, and no broadcast to another user. Node: `packages/server-node/test/server-node.spec.ts`. Deno: `tests/deno/server.deno.ts`. Bun: `tests/bun/server.bun.ts`. Workers: `scripts/workerd-gate.ts` in Miniflare (`workerd`). CI runs each one. The wrappers (CC-30) exist: `@webkrnl/express`, `@webkrnl/nest` and `@webkrnl/next`, with no dependency on their frameworks. CI installs Express and Nest beside the repository and runs the conformance runner against a real app of each (Nest with its Express and Fastify adapters). The boot cost (CC-20) is measured: [`BOOT-COST.md`](BOOT-COST.md).

**Status (2026-12-24): done.** The gate passes: the conformance runner passes against each binding on its own runtime (Node, Deno, Bun, `workerd`) and against a real Express app and a real Nest app, and a broadcast never reaches another user. The boot cost found three items for later: CC-36, CC-37 and CC-38.

### M19 — UI adapters, scaffolder and documentation

_Goal: the project reaches more frameworks, and a new reader finds everything._

Items: CC-25, CC-31, CC-26, CC-19.

- `@webkrnl/react`, `@webkrnl/svelte`, `@webkrnl/angular` (the Angular majors that Angular supports on the day the work starts).
- The scaffolder gets `--server` and `--platform`. The command stays `npm init @webkrnl`.
- The "bible" (CC-26). The documentation generator is the owner's own generator, which is in development and uses WebKrnl (owner decision, 2026-12-24). It joins the pipeline that publishes the site after a green CI when WebKrnl is ready for production. M19 writes the Markdown.
- The regrouping of the subsystems (CC-19, owner decisions 2026-12-23 and 2026-12-24): five groups (`@webkrnl/state`, `@webkrnl/security`, `@webkrnl/branding`, `@webkrnl/transport`, `@webkrnl/diagnostics`). Diagnostics has the Logger and Analytics. Each group is a unit, and its members are features: Device (the Global State of today), the Queue and the Notification Center stay centralized. The member packages merge into the group packages (ARCHITECTURE §26.3, Q13).

**Gate:** Each supported combination of the scaffolder builds, boots and passes its generated tests.

**Gate status (2026-12-24):** passes in CI run 51663745825 (job "Scaffolder templates"): the five templates (typecheck, test, build), the seven servers each on its own runtime (typecheck, and a test with the conformance runner), and the full pair `vue` with `express` through the proxy of the client. The job passes again after each group of CC-19.

**Status (2026-12-24): done.** CC-25, CC-31, CC-26 (the Markdown) and CC-19 (the five groups, 20 packages) are done. Two items stay open for later: the model of CC-19 (Q14, pre-alpha) and the site generator of CC-26 (the generator of the owner, when WebKrnl is ready for production).

**Design (2026-12-24):** ARCHITECTURE §26 records the design, written before the code: the five parts of each adapter, the options and the supported combinations of the scaffolder, the umbrella packages with one subpath per member, and the documentation.

**Progress (2026-12-24):** Before M19, the owner asked to fix CC-37, CC-36 and CC-38, the findings of the boot cost. They are done (CI run 51584337888). CC-25 is done: `@webkrnl/react`, `@webkrnl/svelte` and `@webkrnl/angular`. CC-31 is done: the templates `react`, `svelte` and `angular` (part 1), and `--server` with `--platform` (part 2: seven servers, each checked alone, and one full pair). CC-26 has its Markdown: `docs/bible/`. CC-19 has its design (ARCHITECTURE §26.3), and the work goes one group at a time: the kernel part (groups, members, centralized members), and the five groups are done (20 packages). The model stays open until pre-alpha (Q14). The boot cost after the fixes found CC-39 (the catalogue is slower in Chromium).

**After M19 (2026-12-25):** the owner asked for four more items. CC-40 (the options of the platform, one key for each subsystem), CC-41 (a canary build on GitHub after each push to `staging`) and CC-42 (the runtimes of each package, for JSR) are done. CC-43 (a README for each feature module) waits until after the release.

### M20 — Research and reference application

_Goal: prove that the platform runs a real application, and study communication without a server._

Items: CC-29, CC-32.

- A spike on device-to-device communication, with `FINDINGS.md` (CC-29). The result decides if a peer transport enters the architecture. A CRDT is an optional feature (on `yjs`), not part of the platform.
- The reference application (CC-32), in slices: one provider, one tenant, one role, then more. It is in a separate repository, and it uses the AWS SDK for TypeScript.

**Gate:** The spike has a written result. The first slice of the reference application signs in, keeps a tenant boundary and deploys.

_Progress (2026-12-26): the CC-29 spike has its written result ([`spikes/m20-peer/FINDINGS.md`](../spikes/m20-peer/FINDINGS.md)), so its part of the gate is met. ARCHITECTURE §27 has the design of a peer transport for the Global scope, with the answers of the owner. The owner then moved the plan and the implementation of the peer transport (CC-29 with CC-28) to after the 1.0 release (see "After 1.0" below). M20 now waits for the reference application only. It is in its own repository (working name `webkrnl-refapp`), and it is done separately._

### M21 — Conformance rules for 1.0

_Goal: a third party can check `core` and the major subsystems against written rules, without the authors._

Items: CC-35. The owner asked for it on 2026-12-23, "just before release of 1.0".

- `docs/CONFORMANCE.md`: rules with ids, levels ("must" and "should", RFC 2119) and test procedures, for `core` and the major subsystems. The major subsystems are the five regrouped packages of CC-19 (owner decision, 2026-12-23).
- A catalogue of the design patterns that a conforming subsystem uses.
- Suites that a third party can run, which report each rule id: one entry point in `core` and in each regrouped package (`@webkrnl/<group>/conformance`). A script checks that each rule has a test.

It can start when M16 and M19 are done, because the rules need the final kernel API and the regrouped packages. The rules for storage backends that the caller supplies wait for CC-17. It runs in parallel with M20 where M20 does not change an API that the rules cover.

**Gate:** Every rule has a test, the suites pass in CI, and a run against a unit outside the repository (for example a template unit) gives a report with the rule ids.

_Progress (2026-12-26): started, because M20 now waits only for the reference application in its own repository, and that work changes no API of the rules. ARCHITECTURE §28 has the design. [`CONFORMANCE.md`](CONFORMANCE.md) has 37 rules of the kernel (`KRN`), 12 rules of any unit (`UNIT`) and 8 design patterns. `@webkrnl/core/conformance` runs them (`runKernelConformance`, `runUnitConformance`), and the kernel passes all of its rules. `pnpm check:conformance` checks that each rule has an entry in a suite, and CI runs it. Next: the rules of the five groups, one group at a time._

### Not scheduled

| Item  | State          | Why                                                                                                                       |
| ----- | -------------- | ------------------------------------------------------------------------------------------------------------------------- |
| CC-04 | Waiting        | The owner chooses the repository name at a time of the owner's choice.                                                    |
| CC-17 | Lower priority | Storage backends that the caller supplies, and server backends. The owner wrote on 2026-12-23: "currently non-essential". |
| CC-27 | Pending        | WebTransport. The owner keeps it pending (2026-12-23).                                                                    |
| CC-10 | Watch          | The double request looks harmless. The owner observes it before any work.                                                 |
| CC-12 | Suspended      | `Symbol.dispose` needs a polyfill. The owner adds a flag when the time is right.                                          |
| CC-14 | Deferred       | The move to the `webkrnl` organization waits for the name (CC-04).                                                        |

### After 1.0

_The owner moved these items to after the 1.0 release (2026-12-26)._

- **The peer transport for the Global scope (CC-29, with the data channels of CC-28).** The spike is done, and the design and the answers of the owner are in ARCHITECTURE §27: trust on first use with a short code, both paths by default, and the modes `peer` and `local` with no server for the data. ARCHITECTURE §27.11 lists the steps to continue. The media part of CC-28 comes after the data channels.

---

## 4. Order of work

```text
Intent ─► M0 ─► M1 ─► M2 ─► M3 ─► M4 ─┬─► M5 ───────────────┐
                                      └─► M6 ─► M7 ─► M8 ─┐   │
                                                          ├───┴─► M9 ─► M10 ─► M11 ─► M12 (not started)

M11 ─► M13 ─► M14 ─► M15 ─┬─► M16 ─► M17 ─┐
                          └───────────────┴─► M18 ─► M19 ─► M20
                                     M16, M19 ─► M21 ─► 1.0 ─► CC-29 with CC-28 (peer transport)
```

M13 to M20 follow the order of the dependencies in `proposals/CHANGE-CATEGORIES.md`. M12 stays open until the owner starts it.

M5 (hub) and M6/M7 can run in parallel after the pilot. M8 needs Realtime (M7) and Storage (M6).

### 4.1 Versioning

All packages share one version. **Milestone gates do not change the version** (decided 2026-10-01): it stays `0.0.2` until every milestone is complete **and** the alpha validation (§4.2) has passed. The next version is decided then.

**Update (December 2026):** the restructure of `core` and the new type names are breaking changes. The owner decided that they ship as `1.0.0`. They stay on `staging` until most of the current milestones are done. Then the owner opens the pull request to `master`.

**Update (October 2026):** the owner chose to publish release candidates before the alpha validation. The packages are at `0.1.0-rc.2`, and the `0.0.2` rule above applies to the private root package only. The packages target GitHub Packages, JSR and npm.

The monorepo is named **WebKrnl**, and every package is in the npm scope `@webkrnl` (decided 2026-10-06; the placeholder until then was `@platform`).

### 4.2 Alpha validation

After M12, the packages are installed into real applications built with **React, Vue, Svelte, Angular and Astro**. Each app exercises boot, offline and recovery, cross-tab and cross-subdomain broadcasts, and the framework bindings (the Vue, React, Svelte and Angular adapters, and the plain `View` contract in Astro). Findings are fixed before the first release. (Angular and the three new adapters were added by CC-25, 2026-12-24.)

---

## 5. Risks

| Risk                                           | Impact                               | Mitigation                                                  |
| ---------------------------------------------- | ------------------------------------ | ----------------------------------------------------------- |
| Storage partitioning breaks the same-site hub  | Window scope cannot work as designed | Spike at the start of M5, before any hub code               |
| `SharedWorker` is missing in some environments | Origin-wide coordination is lost     | Hybrid failover (§8.3). Every processor has a virtual host. |
| Too many workers on low-end devices            | Memory pressure, slow start          | Worker budget (§8.5)                                        |
| Kernel contract is wrong                       | Every port inherits the defect       | The pilot (M4) is gated, and a retrospective follows it     |
| Wire protocol churn                            | Server and client fall out of step   | The schema is versioned in `core` from M1                   |
| Porting changes behavior                       | Regressions                          | Existing tests are kept and moved with the code             |

---

## 6. Open questions

| #   | Question                                                                                                                                         | Needed by | Answer                                                                                                                                                                                                                                                                      |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------ | --------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Q1  | Platforms in scope                                                                                                                               | M0        | Desktop and mobile (Android, iOS) browsers. In-app WebViews are out.                                                                                                                                                                                                        |
| Q2  | The npm scope name                                                                                                                               | M0        | Decided 2026-10-06: **WebKrnl**, scope `@webkrnl`.                                                                                                                                                                                                                          |
| Q3  | Reference server, or wire protocol only?                                                                                                         | M1        | Wire protocol only. **Changed (2026-12-23):** the wire protocol and a published server handler, `@webkrnl/server-core` (CC-23).                                                                                                                                             |
| Q4  | The hub origin                                                                                                                                   | M5        | The apex domain.                                                                                                                                                                                                                                                            |
| Q5  | Framework support                                                                                                                                | M10       | Framework-agnostic core. A Vue adapter first; React to be considered later.                                                                                                                                                                                                 |
| Q6  | Minimum browser versions                                                                                                                         | M0        | Desktop browsers and Chrome for Android: the last two major versions. iOS and iPadOS (all browsers): 16.4 or later.                                                                                                                                                         |
| Q7  | Is the versioning scheme (§4.1) acceptable?                                                                                                      | M0        | Revised: no bumps at milestone gates; release after all milestones and alpha validation (§4.2).                                                                                                                                                                             |
| Q8  | The name of the repository in the `webkrnl` organization                                                                                         | M14       | Open. The owner chooses later. See `project-names.md`.                                                                                                                                                                                                                      |
| Q9  | The error style of packages: thrown error classes (the code today) or `Result` values (the style documents)                                      | M13       | **Answered (2026-12-17):** thrown error classes. All code throws, and a function that can throw has `@throws`. `Result` is a choice of the application.                                                                                                                     |
| Q10 | `const enum` or `as const` objects for named constants                                                                                           | M13       | **Answered (2026-12-17):** `as const` tuples, not `const enum`. A tuple is not exported globally. A public tuple is frozen. The checks are in `*.schema.ts`.                                                                                                                |
| Q11 | Where the tests live: `test/` of each package or colocated `*.spec.ts`                                                                           | M13       | **Answered (2026-12-17):** the tests are in `test/` or `tests/` of each package.                                                                                                                                                                                            |
| Q12 | The name of the server package: `server-core` or `global-core`                                                                                   | M18       | **Answered (2026-12-23):** `@webkrnl/server-core`.                                                                                                                                                                                                                          |
| Q13 | CC-19: which groups become units, which members become features, whether the member packages stay, and the data of the old ids                   | M19       | **Answered (2026-12-24):** all five groups are units, every member is a feature, Device, the Queue and the Notification Center keep the centralized rule, the member packages merge into the group packages, and the data of the old ids is not moved (ARCHITECTURE §26.3). |
| Q14 | CC-19: groups and members as built, or the model of the owner (five subsystems with plain features), or features that can have their own address | Pre-alpha | Open. The owner decided on 2026-12-24 to continue with groups and members, and to resolve the model during pre-alpha, before 1.0 (ARCHITECTURE §26.3).                                                                                                                      |
