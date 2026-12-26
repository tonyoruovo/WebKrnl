# Development log

This log tells why the project changed. The list of what changed is in [`../CHANGELOG.md`](../CHANGELOG.md). The newest entry is at the top.

An entry has a date, a title, and short paragraphs. State facts that you checked. Mark a guess as a guess. The first weekly report is in [`../old-docs/reports/2026/week-40.REPORT.md`](../old-docs/reports/2026/week-40.REPORT.md).

---

## 2026-12-26: the canary, the fixes from the documentation generator, and the peer transport

**The canary.** The owner wanted the newest change of `staging` to be ready for live tests, without a strict publish process. The first version was a nightly build. A build after each push that changes a package replaced it. Its name is "canary", because "prerelease" also means a release candidate, and "edge" means an edge runtime in this project. The moving release `canary` first showed the URLs of the dated release, because both releases used one notes file. Now each release has its own notes.

**The documentation generator.** Its first run found broken links, a missing release tag, and declarations that a `nodenext` project cannot read. TypeScript copies the import specifiers of the source into each `.d.ts` file, and the source has no extensions. With `nodenext`, these imports fail, and every type becomes `any`. The consumer sees no error unless it sets `skipLibCheck: false`. The build now writes the `.js` names, and `release:check` refuses a declaration without them. The tag `v0.1.0-rc.2` is on the commit whose `vue-router` peer range matches the package on npm.

**The peer transport.** The CC-29 spike showed that a WebRTC data channel is the only path between two browsers, and that a signed SDP stops a relay in the middle. The owner answered the questions of the design, then moved the work to after the 1.0 release, with CC-28. The owner asked if a short code is enough to authenticate a device. It is, with a commitment step. Without the commitment, the party in the middle can try a million keys in seconds until the six digits match. ARCHITECTURE §27.9 to §27.11 keep the analysis and the steps to continue.

**Conformance (M21).** M20 now waits only for the reference application, which is in its own repository and changes no API of the rules, so M21 started. The rules come from the procedures, not the other way round: each rule was written as a check first, then run against the kernel, then written in `docs/CONFORMANCE.md`. One check failed at first (KRN-14), because it read the persistence before the kernel saved. The kernel saves in a later task, once for the changes of one task, as §5 says. So the procedure was wrong, not the kernel. The unit suite found the faults in three units that break a rule on purpose: a unit that keeps the user data after a sign-out, a unit that shows a private key, and a unit whose `init` throws.

---

## 2026-12-24: M19, the adapters, the scaffolder and the bible

**What happened.** CC-25 (the React, Svelte and Angular adapters) and CC-31 (the scaffolder) are done, and the Markdown of CC-26 (the bible) is written. The owner answered two questions: a group of CC-19 is a unit, with Device as a feature of `@webkrnl/state`, and the site generator is a project of the owner that waits for WebKrnl to be ready for production. CC-19 waits for four more answers (PLAN Q13).

**The templates.** The React and Svelte apps are Vite apps, like the Vue app. The Angular app uses the Angular CLI, because that is what an Angular developer expects. Its dev server takes no Vite plugin, so its mock API is a server of its own on port 8787. pnpm 11 stops an install when a dependency has an install script without a decision, so the Angular app and the servers have a `pnpm-workspace.yaml` that says no to the scripts that only check prebuilt binaries.

**The servers.** A server is a package of its own in `server/`, because each runtime has its own tools (`tsx`, `deno`, `bun`, `wrangler`). The client reaches it through the proxy of its dev server (`dev-api.ts`), so the client code has no address of a server. The templates do not turn on Realtime: Realtime needs a token, and the templates have no sign-in. So the server accepts any token through `demoUserOf`, and the README says to replace it.

**The gate.** Each server runs the conformance runner of `@webkrnl/realtime` in its generated test. The full pair runs the conformance runner through the proxy of the client, so the proxy of the WebSocket is checked too. Two things found on the way: Vitest in `server/` used the config of the client in the folder above, so each server has a config of its own. With `--local`, a server type-checks the sources of `@webkrnl/core`, which name DOM types, so each server has the DOM in `lib`.

**The boot cost after the fixes.** Two CI runs confirm the fixes, and found CC-39: the catalogue is slower in Chromium, and the cause is not known yet.

## 2026-12-24: the three findings of the boot cost (CC-37, CC-36, CC-38)

**What happened.** The owner asked to fix CC-37 and CC-36 before M19, and then CC-38 too. All three are done. Each one had a cause that was not the first guess.

**CC-37: the 5 s of Storage in WebKit.** The shared worker of Storage starts and answers in WebKit. The first boot of a site was fast: the worker refused at once, because a WebKit shared worker cannot store a `CryptoKey` (`DataCloneError`). The wait came after the first visit. Then the key database has keys, and in a WebKit shared worker a read of a stored `CryptoKey` never ends: `count()` answers, `getAll()` does not. The worker never answered the handshake. A dedicated worker reads the keys without a problem. The boot cost showed it because each boot used a new database, so each boot started a new shared worker. In a worker, `KeyStore.open` now writes a test key in a transaction that it aborts, before it reads, and throws `KeyStoreUnsupportedError` when the write fails. Crypto had the same wait on each reload in Safari, and the boot cost did not show it. In WebKit the catalogue now boots in about 0.9 s (it was 5.8 s, measured locally).

**CC-36: the 100 ms of the tab identity.** The proposal was to ask the lock of the tab count. The tab count is a feature that can be off, so the identity now holds a lock of its own, `platform:tab-id:<id>`, and releases it in `pagehide` for the back-forward cache. A stored id whose lock is free is kept at once. A held lock runs the probe as before. The risk was a reload where the old page still holds its lock: then the probe runs, no tab answers, and the id stays. The e2e test measured it: in Chromium, Firefox and WebKit (desktop and mobile), the old page released its lock before the new page ran, and each reload kept its id in 1 to 8 ms (it was about 110 ms).

**CC-38: the Deno process that did not end.** Deno is not installed on this machine, so the search ran in CI. The sanitizers of `Deno.test` found nothing. One `deno run` for each case showed that only Storage, Consent and the catalogue stayed alive, and the resources of Deno after the stop showed `MessageChannel` ports. The scheduler of `@webkrnl/core` listens on a `MessageChannel`. Node lets the process exit after `port.unref()`, but Deno has no `unref()` for a port. The scheduler now opens its channel only while tasks wait. The same trace showed `webLock` resources, so Deno has Web Locks: an earlier note that said otherwise is corrected.

**Tests and CI.** The CC-37 tests in Crypto and Storage store the keys from the main thread, then start a new shared worker. A first limit of 2.5 s failed once in WebKit on a loaded CI machine (3 s), so the limit is 10 s: the test platform waits 30 s for a worker that never answers. The browser job runs the tab identity e2e test. The Deno job runs the two CC-38 tests. Chromium and Firefox did not start on this machine during the work ("spawn UNKNOWN"), so CI checked those engines.

## 2026-12-23: M18 starts: the server handler and the four runtime bindings

**What happened.** The owner kept the Logger out of Transport: a fifth group, Diagnostics, has the Logger and Analytics (CC-19). Then M18 started. ARCHITECTURE §25 records the design, written before the code. `@webkrnl/server-core` and four bindings (`server-node`, `server-deno`, `server-bun`, `server-workers`) exist, so the repository has 25 packages.

**Decisions.**

- The owner approved `authenticate(request)`. The protocol also carries the token in the first `auth` frame and in the `access_token` query parameter, so the function gets `{ token, request }`: the handler finds the token, and the request stays available for a cookie.
- Every connection has a user. The audience of a reserved topic is the user, and the audience of an application topic is a key that the `audience` option gives (the user by default). So a window id or an application message never crosses users unless the application decides it (a room).
- Each core sends each accepted message to a bus, and delivers only what the bus gives back. One process and many processes take the same path, and an adapter for a broker implements two methods.
- `ws` is the only outside dependency, in `server-node`: Node has no WebSocket server.
- On Workers, one Durable Object runs the core, because isolates share no memory. It does not use hibernation, because the subscriptions are in memory.

**Findings.**

- The conformance runner sends the `auth` frame and then its other frames at once. The handler keeps the frames of a socket in one chain, so a frame never runs before the authentication that comes before it.
- Three tests and one example failed at first because a device published in the same tick as the subscriptions of the others. In a real network the subscription arrives first, so the tests now wait one moment. The handler did not change.
- The lint rule for I/O flagged a type-only import of `node:http`. A type import has no effect at run time, so the rule now allows it.
- `node scripts/jsr.ts sync` writes `jsr.json` without the format of Prettier. The content of the new files equals its output.
- On this machine the npm registry answered slowly (up to 200 s for one package). A change of the root `package.json` makes pnpm resolve every root dependency again, so the root tests import the server packages by path.

**The runs on the real runtimes (CI).** Bun passed at the first run. Deno failed twice. First, no frame reached the core: the binding started the connection in the `open` event of the socket, and the error inside that event was silent. Second, with the connection started at once, the error showed: Deno closes the request when it upgrades it, so reading its headers throws "Request closed". The binding now copies the URL and the headers before the upgrade. Workers failed once in the harness, not in the binding: Miniflare names a module by its path from the working folder, and `workerd` refuses a name with "..". With `modulesRoot`, the gate passes on `workerd`: seven rules, isolation between users, and the fallback.

**The wrappers (2026-12-24).** `@webkrnl/express`, `@webkrnl/nest` and `@webkrnl/next` name the few shapes of their frameworks that they use, so they have no dependency on the frameworks, and the repository does not install them. Nest needs decorators for its own classes, but the wrapper has no class: it calls `app.use` and attaches the socket to `app.getHttpServer()`. The gate test with Nest calls the decorators of Nest as functions, so the repository needs no setting for legacy decorators. CI installs Express and Nest beside the repository, as it does for Miniflare. The declarations of the two Node wrappers need `/// <reference types="node" />`, as `create` has: they had no Node types in their own folder.

**The owner's review (2026-12-24).** The owner asked why `receive` checks the closed state only after the authentication. The check before is in `enqueue`, which runs a task only while the socket is open, and `receive` checks at its start. The check after each `await` is needed because the socket can close while the task waits. The review found one real gap: the frames that waited for the identity ran on after the socket closed. They now stop. The owner also asked for one `isNil`: Storage had a copy, and now imports it from `@webkrnl/core`.

**The boot cost (2026-12-24).** One module measures every runtime: Vitest runs it in Node and the browsers, and small scripts run it on Deno and Bun. A workflow can be started by hand only when its file is on the default branch, so the jobs are in `ci.yml` behind the input `boot_cost`. Vitest 5 does not print the console of a test that passes, so the runs use `--silent=false`. The first run on Deno did not end: it measured every case, but the process stayed alive. That is CC-38. The numbers ([`BOOT-COST.md`](BOOT-COST.md)) show two costs in the browsers: about 100 ms of each boot in the tab identity (CC-36), and 5 s for Storage in WebKit, because its shared worker does not answer and the handshake waits for its timeout (CC-37). The 5 s also explains why the M10 gate is slow in WebKit. M18 is done.

---

## 2026-12-23: owner answers for M17 to M21, and M17 is done

**What happened.** The owner answered the open questions of the plan. We recorded each answer in `proposals/CHANGE-CATEGORIES.md` and in the PLAN.

**Decisions.**

- The default probe URL of the templates stays. M17 is done with CC-15 alone: the owner made CC-17 (storage backends) a lower priority, so it left the milestone.
- The type parameter keeps the name `TReadable`, and the list of other names is deleted (CC-16).
- M18 can start: question Q3 changed (the project publishes a server handler), the package is `@webkrnl/server-core`, the application authenticates a connection with `authenticate(request)`, the bindings are `@webkrnl/server-node`, `server-workers`, `server-bun` and `server-deno`, and the boot cost gate is the 95th percentile of 30 runs.
- M19: Angular follows the majors that Angular supports, the command stays `npm init @webkrnl`, and the subsystems regroup into five umbrella packages: State, Security, Branding, Transport and Diagnostics. Global State becomes "Device". The documentation generator is not chosen yet: the owner wants a more robust generator and a pipeline that updates the site after a green CI.
- M20: a CRDT is an optional feature. The reference application is in a separate repository and uses the AWS SDK for TypeScript.
- M21: the major subsystems are the five regrouped packages, each with a `/conformance` entry point, and the levels are "must" and "should". M21 now waits for M19, not for CC-17.
- Pending: WebTransport, WebRTC, the repository move, M12 and `Symbol.dispose`. The template mock does not fail on purpose (CC-10).

**The Logger.** The owner asked if the Logger has a better group than Transport. Our answer was Transport, with a fifth group for diagnostics as a better fit. The owner chose the fifth group: Diagnostics, with the Logger and Analytics.

---

## 2026-12-23: M17 starts: the reachability probe, and a type check of the templates

**What happened.** The owner answered the three questions of CC-15: test both methods and show the results, use an interval that depends on the data saver settings, and give the templates a default URL with a question. The owner also asked for the task "Type-check the scaffolder templates in CI" in this session.

**The template check.** `pnpm check:templates` scaffolds each template with `--local`, installs it, and runs its `typecheck` script. CI runs it in a new job. It found two real faults in the Vue template at once. The template asked for `vue-router` 4, but `@webkrnl/vue` needs 5, and the page read `designSystem.views` when the Design System may not run. It also found a fault of `--local` only: TypeScript saw two copies of `vue`, so a `Ref` of one copy was not a `Ref` of the other. Vite removes the second copy at run time, and the new `{{localPaths}}` placeholder does the same for TypeScript.

**The test of the methods.** `pnpm check:reachability` sends 13 cases with three methods in each browser (results in `proposals/CC-15-PROBE-RESULTS.md`). A `no-cors` request gave no wrong answer in Chromium, Firefox and WebKit, on Linux and Windows. Resource Timing separated nothing: Chromium and Firefox add the same empty entry for a CORS error and for a network failure, and WebKit adds no entry for either. We expected `redirect: 'manual'` to keep a 3xx as "reached", but the Fetch standard does not allow it with `no-cors`, and every engine throws. So the probe follows redirects, and a redirect to a server that is down counts as not reached. We first ran the cases with a timeout of 1.5 s. On Windows, a closed port and a name that does not resolve took longer than that, so the results showed timeouts. The script now waits 8 s.

**Decisions.** The probe is a feature of Global State, because a feature can read Settings and an environment source cannot. Global State gets the command `setReachable`, so the second option of the proposal (any code can push a value) is in too. `online` is `false` while `reachable` is `false`. The default URL of the templates is `https://www.gstatic.com/generate_204`, a public connectivity check. Each user of an app with the default sends it a request at each interval, so the README and the template tell the developer to use the health endpoint of their own server.

**The gate.** The probe refuses a local host, so the browser test gives it `https://health.example.test/health` and a `fetch` that sends the same request to a local health server. The online state becomes `false` when the server stops, with no tab switch and no `online` or `offline` event, and `true` when it starts again (Edge and WebKit locally). The scaffolder gate (M10) answers the probe URL with a Playwright route, and it passes in Chrome, Edge and WebKit.

---

## 2026-12-23: M16, the kernel capabilities

**What happened.** The owner answered the open questions of M16. A loaded unit cannot replace a unit with the same id (CC-22). The readable keys are a union with a placeholder name, a known unit is value nullable and an unknown unit is property nullable (CC-16). The team chooses the control constructor (CC-02). A feature cannot replace a built-in feature, but it can add processors, state and features, or switch the built-in feature off (CC-18; the owner wrote "CC-10", and we read it as CC-18). The owner also asked for conformance rules before 1.0, which became CC-35 and M21.

**Decisions.** ARCHITECTURE §24 records the design. It was written before the code. The new status `DISABLED` means "off on purpose", and the existing rules of §7.1 move the dependents. The constructor is `createControlInterface`, which follows the names of the boundary types. We made a list of names for the type parameter and recommended `TReadable`, which the code uses. (The owner chose `TReadable` later the same day, and the list was deleted.)

**Findings.**

- A check of the policy in both directions (each key in the parameter is readable, and no other key is) makes the parameter invariant. A definition with readable keys then does not fit the general `ISubsystemDefinition` that the kernel takes. `tsc` showed it on the first build. The check is now one-way: the type never shows a key that the view does not have. `defineSubsystem` infers the exact keys.
- The precise control types found a real mismatch: the Global feature of Realtime gave explicit type arguments to `defineUnit`, so the type of its view had no readable key.
- A first draft of CC-22 failed a load with a missing required dependency. The constructor accepts one (the unit waits), so `load` does the same.
- The templates of the scaffolder still used `Platform` and `PlatformOptions`, which the rename of M15 removed. No check type-checks the templates. We checked them with a temporary configuration that maps `@webkrnl/*` to the sources.

**Open.** The owner chooses the name of the type parameter. CI run 51310798701 is green on every job.

---

## 2026-12-23: the owner's answers close M15

**What happened.** The owner answered the open points of M15 in two rounds: the literal rule (C-06), the cycles between files (C-14), the shorthand `{ retry }` of the Logger (CC-01), and the CC-09 audit. In the second round the owner chose module folders for the files with a descriptive name, the 4-places rule for every number, the rule for derived fields, the move of `TTextDirection` to `core`, and validators and constructors for the boundary types only.

**Decisions.**

- A literal with one meaning that is used in 4 or more places goes in a constant that groups the related values. An exported array or object is frozen. A module-level value that is not exported is built on first use. (C-06)
- A cycle of imports is allowed only through a file with no runtime code. Every runtime file has a role name; any other file is a module folder. (C-14)
- A function with a name prints `[Function name]` in the Logger, also for the shorthand `{ retry }`. (CC-01)
- One clock, id source and random source in the kernel (`ctx.now()`, `ctx.ids()`, `ctx.random()`), one retry shape, one circuit status, and public timer helpers in `core`. (CC-09)

**What we did.** Each decision was applied one package at a time, with one commit for each package, and checked by CI. `check:structure` and `check:docs` now enforce the rules that a machine can check: types in types files, no cycle between runtime files, frozen exports, lazy module values, role names, and a `@throws` tag on every function that throws. We used the type checker to replace the repeated literals: a literal changed only where its contextual type was the value list of the constant. `core` lost its last bare `Error`s.

**Findings.** `typeof x === CONSTANT` does not narrow the type in TypeScript 6, so a `typeof` comparison keeps its literal. A `Set` cannot be frozen, so the public `RUNNING_STATUSES` and `RETRYABLE_STATUSES` became frozen tuples with validators. Two CI runs hung in the setup step of Playwright, not in our code. We cancelled one and started it again.

**Open.** Nothing for M15. The next milestone is M16.

---

## 2026-12-17: the build is green again

**What happened.** The owner made a green build the first priority, so the restructure of `core` can go to the remote. The plan and the change list were reordered: M13 is now "Green build and the first commit" (CC-33).

**Findings.** `pnpm typecheck` reported 511 errors. The restructure renamed the public types of `core` with `I` and `T` prefixes, and moved code out of some files, for example `processor/worker.ts`. The other packages still used the old names. The `const enum` types also refused plain strings such as `'WARN'`.

**What we did.** We replaced the enums with frozen tuples and validators (CC-08 for `core`), renamed the imports in 88 files, and repaired the `testing` and `worker` entry points. The rename script touched only names imported from `core`. We checked that it changed no string. In comments it changed one prose word, which we restored. The diagrams now show the new type names. We also finished CC-07.

**Open.** A spec that never ran before (`shared.spec.ts`) has five failing tests. We skipped them and marked them. `check:docs` and `check:examples` are not green yet.

---

## 2026-12-17: answers of the owner to the first review

**What happened.** The owner answered the open questions of the change list. The answers change four items and settle three questions of the plan.

**Decisions.**

- **All code throws.** A function that can throw, including an assertion, has a `@throws <Error>` tag. A `Result` object is an opinion, so the application or the client chooses it. (PLAN Q9, CC-06)
- **`as const` tuples, not `const enum`.** A tuple is not exported to the global scope. If it must be public, it is frozen. The run-time checks are in `*.schema.ts`. (PLAN Q10, CC-08)
- **Tests stay in `test/` or `tests/`.** (PLAN Q11, CC-07)
- **CC-02 changed.** The kernel does not add `views.state`. A constructor for controls does it, and the TSDoc of `IControlInterface` links to it.
- **CC-01 changed.** `{ retry: () => {} }` prints `[Function]`. A named function prints `[Function retry]`. We checked with Node that the three forms have the same `name` at run time. So the sanitizer compares the name with the key of the property. One case stays open: the shorthand `{ retry }`.
- **CC-15 got a rule.** The user supplies the domain of the probe. It must not be `localhost`. Any request that reached the server counts, even with a 3xx, 4xx or 5xx status, or a CORS error.
- **CC-12 is suspended** (it needs a polyfill). **CC-14 is deferred** and CC-04 waits for the owner. **CC-10 is on watch.**
- **CC-03 is done.** The CI trigger was `main`, but the repository has `master` and `staging` only. The owner chose `master`. The workflow and the documents now say `master`.

**Second round of answers (same day).**

- `export * from` is allowed only in the package root barrel and in a barrel one directory level below `src`. We found five `storage` barrels two levels deep that break the rule. (C-03)
- Validators are `isX` and `assertX` in `*.schema.ts`. We advise `function` declarations, because TypeScript refuses an assertion signature on an untyped `const` arrow function (TS2775). (C-05)
- All I/O code goes in `*.io.ts`, and it returns cleanup functions where possible. Only `storage` has such a file today. (C-09)
- Region markers are not added yet. (C-11)
- A module-level `let` is allowed, but it is never exported. A getter and a setter give access. The existing `let` declarations in `core` follow this. (C-13)
- The CI trigger is now `master`. (CC-03)
- The answer that the owner labeled C-06 was about validators, which is C-05 in the conflict list. The literal rule (C-06) still has no answer.

**Corrections to our documents.** The root README said that CI was missing. It is not. The README of `@webkrnl/core` listed `zod` as a peer dependency. The package has no such dependency (checked in `package.json` and in the sources).

**What we did not do.** We changed no package code. The milestones M13 to M16 now follow the answers. The owner still has to answer C-03, C-06, C-09, C-11 and C-13 of the conflict list.

---

## 2026-12-17: feedback review and a new documentation structure

**What happened.** The owner reviewed the state of the project and sent a long list: three missing features, nine issues and many requests for the codebase. We sorted every item into five levels, from low-hanging to advanced. The result is [`proposals/CHANGE-CATEGORIES.md`](proposals/CHANGE-CATEGORIES.md), with 32 items.

**Findings that changed the plan.**

- The "online state changes only on a tab switch" problem has two causes. The notes app replaced `env.online()` but not `env.subscribe()`, so a probe result cannot cause a new read. The library also has no first-class reachability source. (CC-15. We did not reproduce the first cause.)
- The "double request" may not be a bug. The mock server of the notes app answers about half of the `PUT` calls with HTTP 500, and Network retries idempotent requests. The owner asked us not to change the retry behavior. (CC-10)
- The logger edit in the working tree writes the whole source of a function into a log entry. The owner agreed to show only the name. (CC-01)
- The question about `Symbol.dispose` has a good answer: it is not too late, because the change is additive. (CC-12)
- A server handler for the wire protocol (CC-23) conflicts with the earlier decision "wire protocol only" (PLAN Q3). The owner must decide.
- `pnpm check:docs` fails on the restructure of `core` that is not committed: 56 public members, mostly `const enum` members, have no TSDoc block. (CC-07)
- The CI workflow runs on pushes to `main`, but the repository has no `main` branch. (CC-03)

**What we did.**

- `docs/` is now `old-docs/`. A new `docs/` holds the recreated ARCHITECTURE, PLAN, EXAMPLES-FORMAT and WIRE-PROTOCOL, and new pages.
- We wrote the project skill `.claude/skills/webkrnl-conventions/`. It joins three style documents of the owner, `contr.md` and the code of `packages/core/src`. Where they disagree, the code wins, and `references/conflicts.md` lists each difference.
- PLAN has milestones M13 to M20. M12 did not start.
- We changed no package code.

**What we could not do.** The shared conversation that the owner linked is a client-rendered page. Neither the agent nor the browser pane could read it. The owner supplied its answers as three files, and we used those.

**Open.** The owner must choose the repository name, and answer PLAN Q8 to Q12.

---

## 2026-10-10: release candidates

**What happened.** The packages got publish metadata and became release candidates: `0.1.0-rc.1`, then `0.1.0-rc.2`.

**Notes.**

- JSR needs a `jsr.json` in each package and a version for each `workspace:*` dependency. `scripts/jsr.ts` handles both. It calls the downloaded Deno program directly, because the npm wrapper of JSR fails on a path with spaces on Windows.
- The GitHub Packages scope must match the owner of the packages. We made the `webkrnl` organization for this. The `publishConfig.registry` field of a package wins over the `--registry` flag.
- JSR has no API for the runtime-compatibility settings of a package. The owner sets them in the web interface.
- Vitest 5 and `vue-router` 5 arrived with the dependency updates. They needed one fix (`test.api`) and a wider peer range.
- The owner runs every publish. The agent prepares the commands only.

---

## 2026-10-08: M11, the core reorganization

**What happened.** The dead `src/` folder, three unused dependencies and `zod` in `wire.ts` were removed. `@webkrnl/core` got six module folders. Proposals moved to `docs/proposals/` (they are now in `old-docs/proposals/`).

**Note.** The module convention started here: a package splits into modules only when it documents more than one numbered ARCHITECTURE section. The restructure of December 2026 goes further, with role files in each module (`*.types.ts`, `*.const.ts` and so on). See ARCHITECTURE §23.
