# Change categories

> **Status:** Draft. Written 2026-12-17.
> **Source:** The owner's feedback of 2026-12-17 (unimplemented work, issues found, and requests for the codebase), and the answers of the owner to the first review of that feedback.
> **Next step:** [`../PLAN.md`](../PLAN.md) turns these items into milestones (M13 and later).

This file lists every item of the feedback. Each item has an identifier (`CC-nn`), a level, and its own description. An item is complete on its own. You can give one item to a reader (or to another LLM) without the rest of the file, if you also give the terms below.

---

## How to read this file

### Terms

| Term      | Meaning                                                                                                                     |
| --------- | --------------------------------------------------------------------------------------------------------------------------- |
| WebKrnl   | The project. A pnpm monorepo of 28 packages in the npm scope `@webkrnl/*` (20 until M18). Written in TypeScript.            |
| Kernel    | `Kernel` in `@webkrnl/core`. It starts and stops units, and it enforces the dependencies between them.                      |
| Unit      | The base building block of the kernel. A unit has a state, a lifecycle and a control interface.                             |
| Subsystem | A unit that an application can use, for example Storage, Sync or Global State. Each subsystem is a package.                 |
| Control   | The control interface of a unit: its `commands` (actions) and its `views` (observable values).                              |
| View      | An observable value with `subscribe` and `getSnapshot`. A UI adapter binds a view to a framework.                           |
| Scope     | How far a unit reaches: `page`, `tab`, `window` or `global`.                                                                |
| Platform  | `@webkrnl/platform`. `createPlatform` boots a chosen set of subsystems.                                                     |
| Notes app | The test application at `C:\Projects\JavaScript\web\webkrnl-notes`. It is outside this repository. The scaffolder made it.  |
| The owner | The author of the feedback.                                                                                                 |
| Template  | A scaffold in `packages/create/templates` (`vanilla` and `vue`). `npm init @webkrnl <name> -- --template <name>` copies it. |

### Levels

| Level | Name                    | Meaning                                                                            |
| ----- | ----------------------- | ---------------------------------------------------------------------------------- |
| 1     | Low-hanging             | One person can finish it in a short time. The result is clear. No design decision. |
| 2     | Small and contained     | It touches a few files or one package. The design is known.                        |
| 3     | Needs a design decision | The need is clear but the solution is not. Write an ARCHITECTURE amendment first.  |
| 4     | Large                   | It touches many packages, or it is a new package. It needs a plan of its own.      |
| 5     | Advanced                | It depends on level 4 items, or it needs research (a spike) before design.         |

### Item fields

Each item has these fields: **Source** (where the item came from), **Status**, **Summary**, **Context** (facts that we checked in the code), **Required result**, **Constraints** (decisions of the owner), **Depends on**, **Open questions** and **Files**. A fact has a file path. We mark a statement as a **hypothesis** when we did not reproduce it.

A status has one of these values. **Open**: nobody answered the open questions yet. **Decided**: the owner answered, and the work waits for its milestone. **Approved**: the owner accepted the approach. **Watch**: the owner wants more observation before any work. **Waiting**: the owner acts at a time of the owner's choice. **Deferred** and **Suspended**: do not start the work. **Discretion**: the owner left the choice to the team. **Closed** and **Done**: no work remains.

### Index

| ID    | Level | Item                                                           | Status    |
| ----- | ----- | -------------------------------------------------------------- | --------- |
| CC-33 | 4     | Green build: the repository compiles, lints, formats and tests | Done      |
| CC-01 | 1     | Logger shows the name of a function, not its body              | Done      |
| CC-02 | 1     | A constructor for controls                                     | Done      |
| CC-03 | 1     | CI runs on pushes to the real branches                         | Closed    |
| CC-04 | 1     | A list of repository names                                     | Waiting   |
| CC-05 | 1     | New `docs/` and `old-docs/`                                    | Done      |
| CC-06 | 1     | A skill for the conventions                                    | Done      |
| CC-07 | 1     | Naming differences in `@webkrnl/core`                          | Done      |
| CC-08 | 2     | Magic strings become constants                                 | Done      |
| CC-09 | 2     | Merge variables that do the same thing                         | Done      |
| CC-10 | 2     | Possible double request in `IEntityHandle.push`                | Watch     |
| CC-11 | 2     | Switch off a unit or a subsystem                               | Done      |
| CC-12 | 2     | `Symbol.dispose` and `Symbol.asyncDispose`                     | Suspended |
| CC-13 | 2     | CI checks fixtures, examples and docs. A Deno runner.          | Done      |
| CC-14 | 2     | Move the repository to the `webkrnl` organization              | Deferred  |
| CC-15 | 3     | A reachability source for Global State (the online state)      | Done      |
| CC-16 | 3     | Precise control types, without `Partial` and nullable members  | Done      |
| CC-17 | 3     | Storage backends that the caller supplies, and server backends | Lower     |
| CC-18 | 3     | Extra features for the pre-made subsystems                     | Done      |
| CC-19 | 3     | Regroup the subsystems                                         | Decided   |
| CC-20 | 3     | Measure the boot cost of each subsystem                        | Decided   |
| CC-21 | 4     | Refactor the repository to the `core` conventions              | Done      |
| CC-34 | 3     | No empty files, and an `EXAMPLES.md` in every source directory | Done      |
| CC-22 | 4     | Load a subsystem after the kernel starts                       | Done      |
| CC-23 | 4     | `@webkrnl/server-core`: a handler for the wire protocol        | Decided   |
| CC-24 | 4     | Runtime bindings: Node, Workers, Bun, Deno                     | Decided   |
| CC-25 | 4     | UI adapters: React, Svelte, Angular                            | Done      |
| CC-26 | 4     | The "bible": primitives, conventions and cookbooks             | Open      |
| CC-27 | 4     | WebTransport                                                   | Pending   |
| CC-28 | 5     | WebRTC                                                         | After 1.0 |
| CC-29 | 5     | Device-to-device communication without a server                | After 1.0 |
| CC-30 | 5     | Framework wrappers: Express, Nest, Next                        | Open      |
| CC-31 | 5     | The scaffolder gets `--server` and `--platform`                | Decided   |
| CC-32 | 5     | A reference application: federated, multi-tenant, on AWS       | Decided   |
| CC-35 | 4     | Conformance rules for `core` and the major subsystems          | Started   |
| CC-36 | 2     | The tab identity adds 100 ms to a boot                         | Done      |
| CC-37 | 3     | Storage waits 5 s for the shared worker in WebKit              | Done      |
| CC-38 | 2     | The Deno process stays alive after `platform.stop()`           | Done      |
| CC-39 | 3     | The catalogue boots slower in Chromium after CC-36 to CC-38    | Open      |
| CC-40 | 2     | The options of the platform, one key for each subsystem        | Done      |
| CC-41 | 2     | A canary build on GitHub after each push, not on npm or JSR    | Done      |
| CC-42 | 2     | The runtimes of each package, for JSR                          | Done      |
| CC-43 | 1     | A README for each feature module                               | Open      |
| CC-44 | 2     | Fixes from the first run of the documentation generator        | Done      |

### Priority order (2026-12-17)

The owner set the first priority: **the code on the remote compiles, with no errors from `tsc`, ESLint, Prettier or Vitest.** Work starts with the items that make this true. The levels above say how big an item is. This list says when it starts.

| Priority   | Items                               | Why                                                                            |
| ---------- | ----------------------------------- | ------------------------------------------------------------------------------ |
| 1          | CC-33, CC-08 (`core`), CC-07, CC-01 | They make the build green, so the restructure of `core` can go to the remote.  |
| 2          | CC-13                               | CI keeps the build green after the first commit.                               |
| 3          | CC-21, CC-08 (the rest), CC-09      | The conventions across every package.                                          |
| 4          | CC-11, CC-22, CC-16, CC-02, CC-18   | Kernel capabilities.                                                           |
| 5          | CC-15                               | Reachability (done).                                                           |
| 6          | CC-23, CC-24, CC-30, CC-20          | Server runtimes.                                                               |
| 7          | CC-25, CC-31, CC-26, CC-19          | UI adapters, scaffolder and documentation.                                     |
| 8          | CC-32                               | The reference application (in its own repository).                             |
| Before 1.0 | CC-35                               | Conformance rules, just before the 1.0 release (owner, 2026-12-23).            |
| After 1.0  | CC-29, CC-28                        | The peer transport, suspended until after the 1.0 release (owner, 2026-12-26). |
| Lower      | CC-17                               | Storage backends: "currently non-essential" (owner, 2026-12-23).               |
| None       | CC-04, CC-10, CC-12, CC-14, CC-27   | Waiting, on watch, suspended, deferred or pending.                             |
| Done       | CC-01, CC-03, CC-05, CC-06          | No work remains.                                                               |

### Decisions of the owner that apply to many items

1. **Retry behavior stays as it is.** The owner did not ask to change the retry behavior of Sync, Network or any other subsystem, now or soon. A retry that works as designed is not a bug. Fix only real bugs.
2. **The notes app came from the template.** A fix that the notes app needs can belong in `packages/create/templates`. Check the template first.
3. **The conventions of `packages/core/src` apply.** Together with `old-docs/contr.md` and the three style documents the owner supplied, they form the project skill (CC-06).
4. **Write prose in ASD-STE100.** This applies to docs, READMEs, TSDoc, commit messages and error messages.
5. **Do not start M12 (browser-API coverage) without a decision from the owner.** CC-27 is an M12 item. CC-28 was one too, and on 2026-12-26 the owner joined it to CC-29, after the 1.0 release.
6. **All code throws.** A function or method that fails throws an `Error` subclass. A function that can throw, including an assertion, has a `@throws <Error>` tag in its TSDoc. A `Result` object is an opinion, so the application or the client decides on it. The library does not return `Result`. (Answer of 2026-12-17, to CC-06.)
7. **`as const` tuples, not `const enum`.** A tuple of values is never exported to the global scope. If it must be public, it is read-only at run time (frozen). A `*.schema.ts` file holds the checks that let a user test a value at run time. (Answer to CC-08.)
8. **Tests are in `test/` or `tests/`.** They are not next to the source file. (Answer to CC-07.)
9. **The application keeps its own record of units that it turned off, turned on or suspended.** The library does not persist it, and the documentation says this. (Answer to CC-11.)
10. **The owner picks the repository name, at the time of the owner's choice.** No item waits on it for now. (Answer to CC-04 and CC-14.)
11. **The breaking changes ship as `1.0.0`.** The restructure of the directories (it breaks imports of nested files) and the new type names are major changes. They stay on `staging` and go to `master` with the 1.0 release, after most of the current milestones. Do not open the pull request to `master` before the owner asks. (2026-12-17)

---

## Priority 1: Green build

### CC-33: Green build: the repository compiles, lints, formats and tests

- **Source:** The owner, 2026-12-17: "the priority is to commit to remote without compile time errors (eslint, prettier, vitest, tsc)".
- **Status:** Done on 2026-12-17. `pnpm typecheck`, `pnpm lint`, `pnpm format:check` and `pnpm test:node` pass (66 files, 1062 tests, 5 skipped). The owner commits and pushes.
- **What we did:**
  - Replaced the ten `const enum` declarations of `core` with frozen `as const` tuples (`IMPORTANCES`, `LOG_LEVELS`, `HOST_KINDS`, ...). The tuples are not exported from the package. Each has a validator in its `*.schema.ts` (`isLogLevel`, `isHostKind`, ...), built on a new `isOneOf` in `shared/schema.ts`. `UNIT_STATUSES` is now frozen.
  - Updated 88 files in every package and in `tests/` to the new names of `core` (`IView`, `ISubsystemDefinition`, `TLogLevel`, ...). No alias with an old name was added.
  - Fixed the imports of `src/testing/index.ts`. `processor/worker.ts` re-exports `serveProcessor` again, so `@webkrnl/core/worker` works.
  - `test/route.spec.ts` gives its fake `navigation` explicit types, because `THostNavigation` now includes the overloads of the DOM `Navigation`.
- **Resolved (2026-12-17, the owner asked to check both sides):** two were bugs in the code and three were bugs in the tests. `defaultValue('function')` returned the first function that reached the cache of `t_functionCtor`. It now returns a new no-op function. `onlyIncludes` returned `false` when the object had no other keys (`every` on an empty list). `toPromiseOutcome` did not match built-in errors such as `Error`, because `isConstructible` accepts only class syntax. It now uses `instanceof`. Three tests expected a rejection for a handled error, or compared arrays by identity. All 41 tests pass. Before: "returns callable function defaults" (`defaultValue`), "onlyIncludes allows falsy values...", and three tests of `toPromiseOutcome`. They are `it.skip` with a `FIXME(CC-33)` comment. The owner decides if the test or the code is wrong.
- **After the gate (same day):** `check:docs` and `check:examples` also pass. The `EXAMPLES.md` files use the new names. The RPC message types got TSDoc and are marked `@internal`. The example `consent/gate-analytics` failed in about half of the runs, because it waited one `setTimeout(0)` for a broadcast. It now waits for `idle()` of the Queue router. The browser tests were not run on this machine (Playwright does not start here).
- **Summary:** The restructure of `@webkrnl/core` in the working tree was not finished. On 2026-12-17, `pnpm typecheck` reports 511 errors in all 20 packages and in `tests/`. Make `pnpm typecheck`, `pnpm lint`, `pnpm format:check` and `pnpm test:node` pass. Then the owner can commit the restructure and push it.
- **Context (checked on 2026-12-17):**
  - 190 errors are TS2724: other packages import the old names (`View`, `SubsystemDefinition`, `ControlInterface`, `PacketPort`). `core` now exports them with the `I` prefix (`IView`, `ISubsystemDefinition`).
  - 194 errors are TS7006 (implicit `any`). Most follow from an import that does not resolve.
  - 64 errors are TS2322: a string such as `'WARN'` or `'virtual'` is not accepted where the type is now a `const enum` (`LogLevel`, `HostKind`). CC-08 replaces these enums with `as const` tuples, and then the strings are valid again.
  - 25 errors are TS2741: `views` is now required in `IControlInterface`.
  - Some files of `core` hold only a `@fileoverview` block, because their code moved to the role files: `processor/worker.ts` (the entry `@webkrnl/core/worker`) and `state/lifecycle.ts`. Imports of them fail with TS2306.
  - `src/testing/index.ts` (the entry `@webkrnl/core/testing`) imports names that no longer exist.
- **Required result:**
  - `pnpm typecheck`, `pnpm lint`, `pnpm format:check` and `pnpm test:node` pass.
  - The other packages use the new names of `core`. No alias with the old name is added.
  - The entry points `@webkrnl/core`, `@webkrnl/core/testing` and `@webkrnl/core/worker` work.
  - `check:docs`, `check:examples` and the browser tests are the next step. They are not part of this gate, because the owner named `tsc`, ESLint, Prettier and Vitest.
- **Constraints:** Keep the structure that the owner chose for `core`. Do not move code back to the old files. Do not change behavior. The public type names change (the `I` and `T` prefixes), so the changelog says that the release candidate after `0.1.0-rc.2` breaks type imports.
- **Depends on:** CC-08 for the enum part.
- **Open questions:** None.
- **Files:** `packages/*/src`, `packages/*/test`, `tests/`.

---

## Level 1: Low-hanging

### CC-01: Logger shows the name of a function, not its body

- **Source:** Issue 2.
- **Status:** Done on 2026-12-17. Changed on 2026-12-23 after the second owner answer. `describeFunction` in `sanitize.ts` applies the rule below. A new test covers a named, an anonymous, a bound and a class function, and an array item. The README changed. On 2026-12-23 the example output changed to `"[Function retry]"`.
- **Summary:** The logger turns a function in a context value into a placeholder text. The text must show the name of the function. It must not show the source code of the function.
- **Context:**
  - `JSON.stringify(() => {})` returns `undefined`. It does not return `[Function]`. The text `'[Function]'` is the placeholder of the logger itself.
  - The placeholder is in `packages/logger/src/sanitize.ts`, in the `case 'function'` branch of `copy`.
  - The working tree has an uncommitted edit. It returns `` `[Function ${Function.prototype.toString.call(value)}]` ``. That text holds the whole source of the function.
  - A function body can hold secrets, for example a token in a literal. It can also be very long, and it can make a log entry too big. The sanitizer exists to prevent such leaks.
  - The doc comment of `sanitize` (about line 100) still says `'[Function]'`. The example in `packages/logger/src/EXAMPLES.md` (about line 167) expects `"retry": "[Function]"`. `packages/logger/README.md` (about line 88) says the same.
- **Required result:**
  - The placeholder is `[Function name]` for a function that has a name.
  - The placeholder is `[Function]` for an anonymous function (an empty `name`). Use `[Function anonymous]` only if the owner prefers it.
  - The function body never appears in a log entry.
  - The doc comment, `README.md` and `EXAMPLES.md` match the code. A unit test covers a named function, an anonymous function, a class and a bound function.
- **Constraints:** The owner decided: "Don't log function body, just the name." The result of `sanitize` must stay `structuredClone`-able.
- **Depends on:** Nothing.
- **Owner answer (2026-12-17):** Our first expectation was wrong. The owner wants these results:
  - `{ retry: () => {} }` becomes `{ "retry": [Function] }`.
  - `function retry() {}` becomes `[Function retry]`.
  - `const retry = () => {};` gives the same result as `function retry() {}`: `[Function retry]`.
- **Technical limit (checked with Node on 2026-12-17):** At run time, all three functions have the name `retry`. The language gives a name to an arrow function from the property key or the variable. The `name` property alone cannot tell the first case from the other two.
- **Owner answer (2026-12-23):** `[Function retry]` is correct for every function or method that has a name, and `[Function]` for a function without a name. This closes the question about the shorthand `{ retry }`.
- **Rule (implemented on 2026-12-23):** The sanitizer prints `[Function name]` when the `name` of the function is not empty. It prints `[Function]` when the name is empty, for example for an arrow function in an array. The key of the property has no effect. So `{ retry: () => {} }`, `{ retry }` and `function retry() {}` all print `[Function retry]`.
- **Open questions:** None.
- **Files:** `packages/logger/src/sanitize.ts`, `packages/logger/src/EXAMPLES.md`, `packages/logger/README.md`, the logger tests.

### CC-02: A constructor for controls

- **Source:** Issue 5. The answer of the owner (2026-12-17) changed the solution.
- **Status:** Decided on 2026-12-17. Done on 2026-12-23 (M16).
- **Summary:** A subsystem author must not write `views: { state: ctx.state.readable }` by hand. The first idea was a default inside the kernel. The owner scrapped it. Instead, a constructor (a factory function) builds the control interface. It takes the state policy, the commands and the views into account. The TSDoc of `IControlInterface` links to the constructor with an `@see` tag.
- **Context:**
  - `defineSubsystem` takes a `control(ctx)` function that returns `{ commands, views }`.
  - Every example in `@webkrnl/core` and the online subsystem of the notes app write `views: { state: ctx.state.readable }` or `views: {}` by hand.
  - `ctx.state.readable` is a view of the part of the state that `state.policy` marks as `readable`. Its type is `IView<Partial<S>>` (`packages/core/src/state/state.types.ts`).
  - `IControlInterface` is in `packages/core/src/shared/kernel/kernel.types.ts` (about line 379). The constant `NO_CONTROL` is in `kernel.const.ts`. `defineSubsystem` is in `kernel.utils.ts`.
- **Required result:**
  - A public function that builds a control interface. Suggested name: `createControl(ctx, { commands, views })`. The name is open.
  - If the author gives no `views.state` and the policy exposes at least one key, the constructor adds `ctx.state.readable`. If the author gives `views.state`, the constructor keeps it. If the policy exposes no key, it adds nothing.
  - The constructor throws an `Error` subclass for an invalid input and it has a `@throws` tag (decision 6 above).
  - The kernel does not change. It uses the object that `control(ctx)` returns, as it does now.
  - The TSDoc of `IControlInterface` has a `@see` tag that points to the constructor. The examples and the templates use the constructor.
- **Constraints:** A subsystem that returns a plain object still works.
- **Depends on:** CC-16. The type parameter for the state keys belongs in the signature of the constructor, so design both together.
- **Owner answer (2026-12-23):** "Use the surrounding context and the requirements for the implementation to infer this. Use your own recommendations. It can always be amended later."
- **Design (ARCHITECTURE §24.4):** The name is `createControlInterface(ctx, parts?)`. It follows the rule of the boundary types: `isControlInterface`, `assertControlInterface` and `createControlInterface`. It lives in `kernel.utils.ts`. The defaults: `commands` and `views` are `{}` when they are not given, and `views.state` is `ctx.state.readable` when the author gives none and the policy has a readable key. An invalid command or view throws `ValidationError`.
- **Open questions:** None. The owner can amend the name and the defaults later.
- **Files:** `packages/core/src/shared/kernel/kernel.utils.ts`, `kernel.types.ts`, `kernel.schema.ts`, `packages/core/src/EXAMPLES.md`, `packages/create/templates/*`, `docs/ARCHITECTURE.md` §6 and §24.4.

### CC-03: CI runs on pushes to the real branches

- **Source:** Found during the review. The owner did not ask for it.
- **Status:** Done on 2026-12-17. The owner decided to use `master` and to update the documents that said `main`.
- **Summary:** The workflow `.github/workflows/ci.yml` ran on pushes to `main`. The repository has no `main` branch. Its branches are `master` and `staging`. The trigger is now `master`.
- **Context:** `on.push.branches` was `[main]`, so a direct push never started CI. It is now `[master]`. CI also runs on every `pull_request`. A direct push to `staging` does not start CI. The owner did not ask for it.
- **Required result:** Done. The trigger is `[master]`. The documents say `master`.
- **Done with it:** The root README said that CI was missing. It now describes the workflow as it is. The README of `@webkrnl/core` listed `zod` as a peer dependency. The package has no such dependency, so the line is gone.
- **Constraints:** None.
- **Depends on:** Nothing. CC-13 adds more jobs.
- **Open questions:** None.
- **Files:** `.github/workflows/ci.yml`, `README.md`, `packages/core/README.md`.

### CC-04: A list of repository names

- **Source:** Request ("Migrate to a new repo under a GitHub organization and need a new repo name").
- **Status:** The list is done (2026-12-17). The owner chooses the name later, at a time of the owner's choice. No work waits on it now.
- **Summary:** The repository needs a name inside the `webkrnl` organization. The owner rejected `webkrnl/webkrnl`.
- **Context:** The list is in [`../project-names.md`](../project-names.md). It spans subjects of computer science, programming paradigms, coding conventions and software architecture patterns.
- **Required result:** The owner picks one name. CC-14 uses it.
- **Constraints:** The name `webkrnl/webkrnl` is not accepted.
- **Depends on:** Nothing.
- **Open questions:** None for now.
- **Files:** `docs/project-names.md`.

### CC-05: New `docs/` and `old-docs/`

- **Source:** Request.
- **Status:** Done on 2026-12-17.
- **Summary:** The old `docs/` is now `old-docs/`. A new `docs/` holds the documents that the new structure needs.
- **Context:**
  - `git mv docs old-docs` kept the history of every file. `old-docs/` has the old ARCHITECTURE, PLAN, EXAMPLES-FORMAT, WIRE-PROTOCOL, `contr.md`, `proposals/` and `reports/`.
  - The new `docs/` has: `README.md`, `ARCHITECTURE.md`, `EXAMPLES-FORMAT.md`, `PLAN.md`, `WIRE-PROTOCOL.md`, `getting-started.md`, `contributing.md`, `devlog.md`, `changelog.md`, `project-names.md` and `proposals/CHANGE-CATEGORIES.md`.
  - About 26 links in package READMEs and source comments pointed to `docs/proposals/<name>_PROPOSAL.md`. They now point to `old-docs/proposals/`.
- **Required result:** All links resolve. The owner reviews the content of the recreated documents.
- **Constraints:** Create no new file in `docs/` before the rename. This was done in the correct order.
- **Depends on:** Nothing.
- **Owner answer (2026-12-17):** Yes. A per-subsystem proposal moves back to `docs/proposals/` when someone amends it. Move the file with `git mv`, and fix the links to it in the same change.
- **Open questions:** None.
- **Files:** `docs/`, `old-docs/`, `README.md`, `packages/*/README.md`, a few `src` comments.

### CC-06: A skill for the conventions

- **Source:** Request.
- **Status:** Done on 2026-12-17.
- **Summary:** One skill holds the coding and directory rules of the project, for people and for LLMs.
- **Context:** The skill is in `.claude/skills/webkrnl-conventions/`. `SKILL.md` is the central file. The `references/` folder has the detail. It combines these sources:
  - the three style documents of the owner (`restructuring.md`, `reinforced.md`, `schema-needed.md`),
  - `old-docs/contr.md`,
  - the code in `packages/core/src`.
- **Required result:** The owner reviews the points where the sources disagree. The file `references/conflicts.md` lists them.
- **Constraints:** Where the style documents and the code disagree, the skill follows the code, and it lists the difference.
- **Depends on:** Nothing.
- **Owner answers (2026-12-17):** All code throws (no `Result`). Constants are `as const` tuples with checks in a `*.schema.ts` file. Tests stay in `test/` or `tests/`. The skill records these answers.
- **Open questions:** None in `references/conflicts.md`. The owner decided C-06 (literals) and C-14 (cycles) on 2026-12-23, and answered the two readings the same day: a number with two or more digits follows the 4-places rule, and the files with a descriptive name become module folders.
- **Files:** `.claude/skills/webkrnl-conventions/**`.

### CC-07: Naming differences in `@webkrnl/core`

- **Source:** Found during the review of the restructure.
- **Status:** Done on 2026-12-17, except the decision on the five skipped tests (see CC-33). `processor.errors.ts` is now `processor.error.ts`. The spec moved to `test/`. The five `storage` barrels use named exports, generated with the TypeScript compiler. The issue template link is corrected.
- **Summary:** A few names in `packages/core/src` do not follow the file roles that the rest of the package uses.
- **Context:**
  - `processor/processor.errors.ts` used the plural (renamed to `processor.error.ts` on 2026-12-17). The other modules use `*.error.ts`.
  - `src/index.ts` uses `export *` for its seven module barrels, and `shared/index.ts` uses `export * from './kernel'` and `export * from './types'`. The barrels of the modules use named exports.
  - `shared/utils.spec.ts` sits next to its source. Tests of the package are in `packages/core/test/`.
  - `.github/ISSUE_TEMPLATE/config.yml` links to `tonyoruovo/web-subsystem`. That repository name is old.
  - Several files are still outside a role file (`processor/budget.ts`, `host.ts`, `scheduler.ts`, `scope/wire.ts`, `state/view.ts`). This is a step of the restructure, not an error. CC-21 finishes it.
  - On 2026-12-17, `pnpm check:docs` fails with 56 public members that have no TSDoc block. They are in `packages/core/src` only: 20 in `transport/transport.types.ts`, 17 in `processor/processor.const.ts`, 9 in `packet/packet.const.ts`, 4 in `unit/unit.const.ts`, 4 in `scope/scope.const.ts`, and 2 in two type files. Most are members of the new `const enum` declarations. `pnpm check` fails until they have blocks.
- **Required result:** Rename `processor.errors.ts` to `processor.error.ts` and update imports (done). The rule for `export *` is decided (C-03): it is allowed only in the package root barrel and in a barrel one directory level below `src`. So `src/index.ts` and `shared/index.ts` already follow it, and no change is needed. Check the other barrels of `core`: a barrel two or more levels below `src` (for example `shared/kernel/index.ts`) uses named exports. Move `shared/utils.spec.ts` to `packages/core/test/` (decided). Correct the old URL.
- **Constraints:** The owner is in the middle of the restructure of `core`. Make these changes after the owner commits it.
- **Depends on:** The owner commits the restructure of `core`.
- **Owner answer (2026-12-17):** Tests stay in `test/` or `tests/`, because this organizes a package better. The owner accepts that a colocated spec communicates its link to the source more clearly. So move `shared/utils.spec.ts` to `packages/core/test/`.
- **Open questions:** None.
- **Files:** `packages/core/src/processor/*`, `packages/core/src/shared/index.ts`, `.github/ISSUE_TEMPLATE/config.yml`.

---

## Level 2: Small and contained

### CC-08: Magic strings become constants

- **Source:** Issue 9. The owner wrote "magic numbers". The examples show that the owner means magic strings.
- **Status:** Done on 2026-12-17 (M15). The rule for the other literals (C-06) was applied on 2026-12-23.
- **What we did:**
  - 61 value lists in 15 packages are now frozen `as const` tuples in `*.const.ts`. Each type comes from its tuple (`type TX = (typeof X)[number]`), and each has a public validator in `*.schema.ts` (`isAuthStatus`, `isHttpMethod`, `isBackendKind`, `isTextDirection`, ...), built on `isOneOf` of `@webkrnl/core`. Tests: `test/validators.spec.ts` in each package.
  - 34 of these lists were inline unions without a name (for example `direction: 'ltr' | 'rtl'`). They now have public type names (`TTextDirection`, `TDensity`, `TWindowConnection`, `TDeliveryOutcome`, `TSocketAuth`, ...).
  - The tuples are internal. Only `TEMPLATES` of `@webkrnl/create` was already public, so it is now frozen.
  - The four op kinds of the storage backends (`TCacheOpKind`, `TIDBOpKind`, `TWALOpKind`, `TWebStorageOpKind`) are now aliases of `TTransactionOpKind`, because they had the same values.
  - 88 bare subsystem ids (`target: 'storage'`, `ctx.dependency('settings')`, `ctx.watch('network')`) are now constants. A package that depends on the owner package imports its constant. The other packages keep an internal copy, and `packages/platform/test/peer-ids.spec.ts` checks that each copy equals the original. The processor ids (`CRYPTO_PROCESSOR_ID`, `COORDINATOR_PROCESSOR_ID`, ...) and the refresh lock name of `auth` are constants too.
- **Kept as literals on purpose:** the key lists of `Pick` and `Omit`, DOM event and `console` method names, the internal tab messages of `global-state`, the structural views of a type of another package (the HTTP methods of `INetworkLike` in `realtime` and of `ISyncNetwork` in `sync`), and the exempt `realtime/src/conformance.ts`. A comparison with a typed value (`status === 'open'`) stayed, because the type checks it. On 2026-12-23 the owner decided C-06: a value with one meaning that is used in 4 or more places goes in a constant that groups the related values. So the value lists that repeat are now read by name (`UNIT_STATUS.SUSPENDED`, `namedValues` of `core`), and so are the DOM event names that repeat.
- **Summary:** A string that has a meaning must have a name in a `*.const.ts` file. The type comes from that name. The caller uses a frozen array or an enum, not a bare string.
- **Context:**
  - `packages/core/src/unit/unit.const.ts` is the model: `UNIT_STATUSES` is a tuple `as const`, and `TUnitStatus` comes from it. `packet.const.ts` uses `const enum` (`Importance`, `LogLevel`) and a union type that accepts both the enum and the string.
  - The notes app has `onlineProbingRequest = ['suspend','resume','start','stop','probeNow'] as const`. The code reads it by a number index, so the strings are hidden behind magic numbers.
  - Likely places in the library: the `kind` values (`'centralized'`, `'featurized'`), the `scope` values (`'page'`, `'tab'`, `'window'`, `'global'`), event ids such as `'auth:whoami'`, setting names, and status strings in other packages. We did not audit them yet.
- **Required result:** A list of every repeated or meaningful string literal in `packages/*/src`. Each one gets a constant in the `*.const.ts` of its module. Public types come from the constants. The documentation shows the constants, not the strings.
- **Constraints:** The change must keep the public API compatible. A function that took `'tab'` must still accept `'tab'`.
- **Depends on:** CC-21 (same files).
- **Owner answer (2026-12-17):** Use `as const`. It causes fewer bugs than `const enum`. These rules apply:
  - The tuple, for example `const someEnum = [/* all my values */] as const`, is not exported to the global scope.
  - If the tuple must be exported, it is read-only at run time. Freeze it with `Object.freeze`.
  - Each `*.schema.ts` file has the run-time checks (`isX`, `canX`) for the values. A user can call them to test a value.
  - The types come from the tuple: `type TX = (typeof X)[number]`.
- **What this changes:** `packages/core/src` now has `const enum` declarations (`Importance`, `LogLevel`, the processor and transport constants). Replace them with frozen tuples, and replace each use. This also removes most of the 56 members that `check:docs` reports without TSDoc (CC-07), because the new constants get a TSDoc block when we write them. The risk that we flagged before (Node type stripping, `isolatedModules`, consumers of `dist/*.d.ts`) no longer applies.
- **Open questions:** The tuples that the notes app or other packages already export as public values: which ones need the "must be public" exception? Decide per case. (In the library only `TEMPLATES` was public. It is frozen.)
- **Files:** every `packages/*/src/*.const.ts`, and the files that use bare strings.

### CC-09: Merge variables that do the same thing

- **Source:** Request ("Merge variables that do the same thing within a subsystem").
- **Status:** Done on 2026-12-23. The audit report is [`CC-09-AUDIT.md`](CC-09-AUDIT.md). Section 1, the rule for derived fields and item 3.7 are applied.
- **Summary:** Inside one subsystem, two variables (or two state fields, or two options) can hold the same information. Merge each pair into one.
- **Context:** The owner gave no list. Examples to check: the two `online` values in the notes app (`state.online` of Global State and `snapshot.online` of the online probe), and the options that several subsystems repeat (`now`, `ids`, retry counts).
- **Required result:** A short audit report: for each subsystem, the pairs that we found and the decision (merge or keep, with the reason). Then the merges.
- **Constraints:** No change of public behavior without an amendment. An option that a user already sets stays accepted.
- **Depends on:** CC-21 (same files).
- **Owner answer (2026-12-17):** The owner accepts such an audit.
- **Owner answer (2026-12-23):** "For the Item 1 of the audit, apply all your recommendations."
- **What we did (2026-12-23):**
  - 1.1: `ctx.now()`, `ctx.ids()` and `ctx.random()` read the clock, the id source and the random source of the kernel. The new kernel option `random` sets the random source. The `now`, `random` and `ids` options of the subsystems are deprecated, and they still win when they are set. Two standalone functions keep their own option, because they run outside a unit: `resolveTabIdentity` (`ids`, with the `tab_` prefix) and `createWindowClient` (`random`). The Window transport gives `ctx.random()` to its client.
  - 1.2: `IRetryOptions` (`retries`, `baseMs`, `strategy`) in `core`, and a `retry` option in Auth, the Hub, Network (also for one request), the Queue, Realtime and Sync. The old options are deprecated. The Hub and Sync accept a limit now. The default is still no limit.
  - 1.3: `TCircuitStatus` and `isCircuitStatus` in `core`, lower case. Network and the Notification Center use them. Breaking for the Notification Center: the values were upper case.
  - 1.4: kept. The TSDoc and the READMEs say that Global State is the source of `online`.
  - 1.5: `after`, `every` and `sleep` are public in `core`, with `{ unref: true }` and an optional signal. Nine packages deleted their copies.
- **Owner answer (2026-12-23, second round):** adopt the rule for derived fields, and move `TTextDirection` to `core`. Both are done: the six derived fields have a `Derived from` line, a test checks `IGlobalStateData.status`, and `TTextDirection` is in `core`.
- **Open questions:** None.
- **Files:** every package.

### CC-10: Possible double request in `IEntityHandle.push`

- **Source:** Issue 4. The owner wrote that "it may be nothing".
- **Status:** Watch. The owner wrote on 2026-12-17: "This seems benign, further observation is needed." Do no work now. We did not reproduce the problem.
- **Summary:** The owner saw the server receive a request two times for one `push` of a Sync entity. Find out if this is a bug.
- **Context:**
  - Sync keeps an outbox with at-least-once delivery. `pushAll` in `packages/sync/src/sync.ts` calls `definition.push(change, { network })`. A Web Lock `platform-sync:<name>` stops two tabs from pushing at the same time.
  - Network retries a request up to 3 times by default (`packages/network/src/network.ts`). `PUT` and `DELETE` count as idempotent. A status of 408, 425, 429 or 5xx causes a retry with a backoff, and a `Retry-After` header is respected. A timeout is not retried.
  - The notes app has its own `mock-api.ts` (256 lines). It answers a `PUT` with HTTP 500 and the text "The server is currently busy" in about half of the calls. This is the main suspect: a 500 causes up to three more requests from Network, and then Sync can retry the whole change.
  - The mock of the template (`packages/create/templates/shared/mock-api.ts`) does not fail by chance. We did not run the template.
  - **Hypothesis 2:** Vite hot module reload runs `main.ts` again, and the page then has two platforms with two Sync instances.
- **Required result:**
  1. Write a deterministic test. A fake server always answers 200. The test counts the requests for one `push`. The expected count is 1.
  2. If the count is 1, close the item as "not a bug". Add a paragraph to the README of `@webkrnl/sync` that explains how the retries of Network and Sync combine. Add a comment to the notes mock and to the template if it applies.
  3. If the count is 2 or more, find the cause and fix it.
- **Constraints:** Do not change the retry policy of Sync or Network (see the decisions above). Fix only a real bug.
- **Depends on:** Nothing.
- **Owner answer (2026-12-23):** The mock of the template does not fail on purpose.
- **Open questions:** The owner observes first. If the double request comes back with a server that does not fail, start the steps above.
- **Files:** `packages/sync/src/sync.ts`, `packages/sync/test/`, `packages/network/src/network.ts`, `packages/sync/README.md`, `packages/create/templates/shared/mock-api.ts`.

### CC-11: Switch off a unit or a subsystem

- **Source:** Request ("Manually switch off a unit (feature) or a whole subsystem in the kernel").
- **Status:** Decided on 2026-12-17. Done on 2026-12-23 (M16).
- **Summary:** The application must be able to turn off a feature or a subsystem on purpose, and to turn it on again.
- **Context:**
  - `IUnitHandle` (`packages/core/src/shared/kernel/kernel.types.ts`) has `restart`, `suspend`, `resume` and `destroy`. `destroy` throws for a centralized root subsystem.
  - `kernel.unit(id)` returns the handle. `platform.unit<C>(id)` returns `C | undefined`.
  - `createPlatform` can leave out some subsystems with its options.
  - A suspended unit starts again with the platform on the next boot. There is no setting that keeps a unit off.
- **Required result:**
  - A kernel option (for example `disabled: ['sync', 'analytics:beacon']`) that stops the kernel from starting a unit.
  - A way to turn a unit off and on at run time. The dependents must follow. A required dependent also stops. An optional dependent goes to late binding.
  - A rule for the centralized subsystems: define what "off" means for Queue and Notification Center, or forbid it.
- **Constraints:** None from the owner.
- **Depends on:** CC-22 (load after boot) is a related change of the same file.
- **Owner answer (2026-12-17):** Yes, our assumption is right. The application keeps its own record of the units that it turned off, turned on or suspended. The library does not persist this. The documentation says this clearly: the README of `@webkrnl/core`, `@webkrnl/platform` and the TSDoc of the option and of the handle methods.
- **Open questions:** None.
- **Design (ARCHITECTURE §24.1):** A new status `DISABLED`, the kernel option `disabled`, and `disable` and `enable` on the handle. A centralized subsystem cannot be switched off (`CentralizedDisableError`). Its features can.
- **Files:** `packages/core/src/shared/kernel/*`, `packages/platform/src/platform.ts`, `docs/ARCHITECTURE.md` §3, §4, §7 and §24.1.

### CC-12: `Symbol.dispose` and `Symbol.asyncDispose`

- **Source:** Request ("Is it possible, or too late?").
- **Status:** Suspended on 2026-12-17. Do not start the work.
- **Summary:** Answer: it is not too late. The change can be additive. Subscriptions, handles and units return a cleanup function now. They can also support `using` and `await using`.
- **Context:**
  - The cleanup type is `TDisposer` (`packages/core/src/unit/unit.types.ts`). The `View.subscribe` method returns such a function.
  - Explicit resource management (`using` declarations) is part of recent TypeScript (5.2 and later). The root `tsconfig.json` has `lib: ["ES2022", "DOM", "ESNext.Intl", "ESNext.Error"]`. It does not include `ESNext.Disposable`.
  - The browser targets include iOS and iPadOS 16.4 (`.browserslistrc`). A runtime of that age does not define `Symbol.dispose`. We believe a polyfill is needed. **We did not verify the support of each browser.** Check it before the work starts.
- **Required result:**
  - A returned disposer is still a callable function. It also has `[Symbol.dispose]` (and `[Symbol.asyncDispose]` where the cleanup is asynchronous). Old code that calls the function keeps working.
  - `Kernel`, `IUnitHandle` and the subsystem controls support `await using`.
  - A small guarded polyfill defines the symbols when they are missing. The package documents this.
  - The `lib` setting is updated. The examples show one `using` case.
- **Constraints:** No break of the public API.
- **Depends on:** CC-21 (the types change in the same files).
- **Owner answer (2026-12-17):** Suspend the item, because the support needs a polyfill. The two ways out are to raise the minimum browser version, or to add a flag. The owner adds a flag when the time is right.
- **Open questions:** None until the owner resumes the item.
- **Files:** `packages/core/src/unit/unit.types.ts`, `packages/core/src/state/view.ts`, `packages/core/src/shared/kernel/*`, `tsconfig.json`.

### CC-13: CI checks fixtures, examples and docs. A Deno runner.

- **Source:** Request ("CI must validate fixtures among other things. Deno may need its own runner").
- **Status:** Partly done on 2026-12-17 (not yet run in CI). `ci.yml` now runs `check:docs` (check job), `check:examples` (browser job), and a new release job with `pnpm build`, `pnpm release:check` and `node scripts/jsr.ts check`. The wire fixtures (`core/test/wire-fixtures.spec.ts`) and the conformance runner against an in-memory server (`realtime/test/conformance.spec.ts`) already run in `test:node`. **Deno (decided 2026-12-17: smoke tests for now):** `tests/deno/smoke.deno.ts` has four tests with `node:test` and `node:assert`. The CI job `deno` runs them with the flags of `scripts/jsr.ts`. They passed under Deno in CI on 2026-12-17 (run 50051088145), with `--no-check`, because Deno does not accept the `moduleResolution` of `tsconfig.json`. The `tsc` job checks the types. **JSR dry run:** the owner chose to ignore its Windows failure until the pull request to `master`. `scripts/jsr.ts check` failed locally on Windows (it could not open a `package.json` it had changed, and left it changed). We expect Linux CI to pass. This is not verified.
- **Summary:** CI must run every check that `pnpm check` runs, and also the wire fixtures. A second runner must run the tests under Deno.
- **Context:**
  - The CI workflow runs typecheck, lint, `format:check`, `test:node` and `test:browser`. It does not run `check:docs`, `check:examples`, the end-to-end tests, the build, `release:check` or the JSR check.
  - The conformance fixtures are in `@webkrnl/realtime/conformance`. A server team runs them against its own server. No CI job runs them against the in-repo double (`scripts/test-ws-server.ts`).
  - The tests use Vitest. Vitest does not run under Deno as a Deno test. Options: run the same test files with `deno test` through a compatibility layer, or write a small set of smoke tests for Deno.
  - Locally, the Playwright browsers for Chromium and Firefox do not start on the machine of the owner (`spawn UNKNOWN`). This is an environment problem and it is not caused by code. CI uses a clean runner.
- **Required result:**
  - Jobs for `check:docs`, `check:examples`, the build, `release:check` and `jsr check`.
  - A job that runs the conformance fixtures against the double.
  - A Deno job. Decide the method in an ARCHITECTURE amendment first.
  - The end-to-end tests run on a schedule, or on `master`, if they are too slow for every pull request.
- **Constraints:** The checks that run in CI must also run with `pnpm check` on a machine of a contributor.
- **Depends on:** CC-03.
- **Owner answer (2026-12-17):** Yes. The Deno job blocks a merge, like the other jobs.
- **Open questions:** None. Choose the method of the Deno runner in an ARCHITECTURE amendment first.
- **Files:** `.github/workflows/`, `package.json`, `scripts/`.

### CC-14: Move the repository to the `webkrnl` organization

- **Source:** Request.
- **Status:** Deferred on 2026-12-17. The owner keeps it pending (2026-12-23). The owner will choose the name and the time (see CC-04). Do not start.
- **Summary:** Move the repository from `tonyoruovo/WebKrnl` to the `webkrnl` organization, with the name from CC-04.
- **Context:** The old address is in many places:
  - `package.json` (`repository`, `homepage`, `bugs`),
  - `scripts/release.ts` (`repoUrl` at line 37, the homepage at line 101, the bugs URL at line 102),
  - every package `package.json` (the release script writes them),
  - the `jsr.json` files and the README banners,
  - `.github/CODEOWNERS` (`@tonyoruovo`) and `.github/ISSUE_TEMPLATE/config.yml` (an older name),
  - the links inside `docs/` and `old-docs/`.
  - The 20 packages are public on GitHub Packages under the `webkrnl` scope. A GitHub package connects to a repository through the `repository` field.
- **Required result:** The repository transfer (or a new repository) is done by the owner. The code uses one source for the address. The old address redirects. Do this before the next publish.
- **Constraints:** The agent does not publish. The owner runs the registry commands.
- **Depends on:** CC-04.
- **Open questions:** Transfer the repository (keeps issues, pull requests and the redirect) or start a new one? We recommend a transfer. The owner answers when the move starts.
- **Files:** the files in the list above.

---

## Level 3: Needs a design decision

### CC-15: A reachability source for Global State (the online state)

- **Source:** Issue 3.
- **Status:** Decided on 2026-12-17. Done on 2026-12-23 (M17). The owner confirmed that the cause is in both the application and the library ("It mixes and matches both").
- **Summary:** `globalState.views.state.getSnapshot().online` is not reliable. The value changes only when the user switches tabs or windows. Other code depends on it, for example a scroll-pagination prefetcher that must know about connectivity and about how busy the platform is. The owner wants another way, for example a check of the health of a private server.
- **Context:**
  - `createBrowserEnvironment` (`packages/global-state/src/environment.ts`) reads `navigator.onLine`. It listens to `online` and `offline` on the window and to `visibilitychange` on the document. `navigator.onLine` cannot detect a captive portal, a VPN problem, or a network with no internet access.
  - `IEnvironmentSource` has three members: `online()`, `visible()` and `subscribe(listener)`.
  - `createGlobalState` (`packages/global-state/src/global-state.ts`) computes the state again when `ctx.statuses` or `environment.subscribe` fires. It has no option to add a feature.
  - **Cause in the application:** the notes app replaces `env.online` with a function that reads the result of its own online-probe subsystem. It does not replace `env.subscribe`. A result of the probe cannot make Global State read the value again. The state changes only when a browser event fires. A change of a unit status can also trigger it by chance (`busy(false)` ends a settle). This explains why the behavior looks erratic. **This is a hypothesis that we did not reproduce.**
  - **Problems in the notes app:** the probe uses 12 fixed public URLs (several with `http://`, which a page with `https://` blocks as mixed content). It sends `no-cors` requests, so it cannot read the status. It subscribes a new handler on each `suspend` or `resume` and it releases only the last one, so handlers leak. A `switch` case falls through (`case "resume": boot(scope);`).
  - **Cause in the library:** the library has no first-class way to supply a reachability value, and nothing lets other code push a value into Global State. `@webkrnl/sync` and `@webkrnl/network` read `navigator.onLine` themselves when Global State is absent.
  - The vanilla template does not have a probe. It shows only `state.online`. The notes app added its own.
- **Required result:**
  - A reachability source for `IEnvironmentSource`. Compare two options. Option (a) is `createProbeEnvironment({ url, intervalMs, timeoutMs, fetch })`, which checks the health endpoint of the application. Option (b) is an `environment.set(partial)` method, which lets any code push a value. Compose the result with `navigator.onLine`.
  - `subscribe` always fires when the value changes.
  - "Reachable" stays separate from "busy" in the state. The prefetcher reads both.
  - The probe stops while the page is hidden, and it uses backoff while the server is down.
  - The template shows the correct use. The notes app (outside the repository) takes the fix from the template.
  - A test with a fake environment proves that a change of reachability reaches a subscriber without a tab switch.
- **Constraints:** The change must keep `createBrowserEnvironment` and `createStaticEnvironment` compatible. The owner wants the fixes in `packages/create/templates`, not in the notes app.
- **Depends on:** CC-18 (a probe is easiest as a feature of Global State). CC-08 for the request names.
- **Owner answer (2026-12-17):**
  - The probe is pluggable. The user supplies the domain (the URL) and the library validates it.
  - The domain must not be `localhost`. Reject `localhost`, `127.0.0.1`, `[::1]` and a name that ends in `.localhost`. Throw an `Error` subclass with a `@throws` tag.
  - A request counts as "reached" when the request is known to have reached the server. This holds for a 3xx, a 4xx and a 5xx status, and for a CORS error. A failure of the network, of DNS or of TLS, and a timeout, count as "not reached".
- **How to tell a CORS error from a network failure:** A `fetch` call rejects with a `TypeError` in both cases, and the page cannot read the reason. Use a method that separates them. Two candidates: send the request with `mode: 'no-cors'` (an answer of any status gives an opaque response, so the server was reached, and a rejection means it was not), or use the Resource Timing entry of the request. **This is a hypothesis. Test it in each supported browser before the design is final.**
- **Owner answers (2026-12-23):**
  - Method: "Run the tests for both and show us the results." The results are in [`CC-15-PROBE-RESULTS.md`](CC-15-PROBE-RESULTS.md). `no-cors` gave no wrong answer in Chromium, Firefox and WebKit, on Linux and Windows. Resource Timing separates nothing in any engine.
  - Interval: it depends on the data saver settings of the platform (Settings): `FULL` 30 s, `CONSERVATIVE` 2 min, `MINIMAL` or the data saver 5 min.
  - Template domain: "Both. If none is provided, use the default else ask for one." The scaffolder takes `--probe-url`. Without it, it asks in a terminal (Enter keeps the default) and uses the default without a terminal.
- **Design (ARCHITECTURE §10.1.1):**
  - `createReachabilityProbe({ url, intervalMs?, timeoutMs?, fetch?, environment? })` is a feature of Global State (`global-state/reachability`). It sends a `no-cors` GET without cookies, referrer or cache. It follows redirects, because `no-cors` does not allow `redirect: 'manual'`, so a redirect to a server that is down counts as not reached.
  - Global State has a new field `reachable` (`true`, `false` or `null`) and a new command `setReachable`. `online` is `environment.online() && reachable !== false`. Both options of the proposal are in: the probe (a) and the push (b).
  - `ProbeUrlError` for a URL that is not valid. `isProbeUrl` checks a value.
  - The default URL of the templates is `https://www.gstatic.com/generate_204` (`DEFAULT_PROBE_URL` of `@webkrnl/create`). The owner kept it on 2026-12-23.
- **Open questions:** None.
- **Files:** `packages/global-state/src/environment.ts`, `packages/global-state/src/global-state.ts`, `packages/sync/src/sync.ts`, `packages/network/src/network.ts`, `packages/create/templates/*`, `docs/ARCHITECTURE.md` §10.1.

### CC-16: Precise control types, without `Partial` and nullable members

- **Source:** Issue 6.
- **Status:** Decided on 2026-12-17. Done on 2026-12-23 (M16).
- **Summary:** The contract of the control interface forces the implementer, and the caller, to handle `undefined` in many places. Make the types precise.
- **Context:**
  - `ctx.state.readable` has the type `IView<Partial<S>>`. Every field is optional, even a field that the policy exposes. A snapshot is then partial, so each reader must check each field.
  - `IUnitHandle.control` is `C | undefined` while the unit does not run. `platform.unit<C>(id)` returns `C | undefined`.
- **Required result:**
  - `readable` has a type that picks exactly the keys that the policy marks `readable`. The type comes from the policy.
  - A decision on how to type a control that may not exist (a result type, a `running` guard, or an `unit.require()` that throws).
  - Subsystem authors write no `| undefined` for a value that always exists.
- **Constraints:** The change touches the public types. Follow the rule of `contr.md`: public types have optional keys. A private type can use `T | undefined`.
- **Depends on:** CC-02 (same code).
- **Owner answer (2026-12-17):** A type parameter. The state keys that the policy exposes become a type parameter of the control (and of the constructor from CC-02). The runtime policy object stays, and the type parameter must agree with it. A helper or an `as const` literal can infer the type.
- **Owner answer (2026-12-23):**
  - Use a placeholder name for now. Make a list of names from coding conventions, related concepts of computer science and design or architecture patterns, and recommend one from the list. The placeholder was `TReadable`, which was also the recommendation.
  - Later the same day: use `TReadable`, and delete the list of names.
  - The shape is a union of key names.
  - A unit that the kernel knows at construction (a feature `<unit>/<feature>` included) is value nullable: `C | undefined`. An unknown unit is property nullable: `property?: C`. A runtime check returns `value is <the control without undefined>`.
- **Design (ARCHITECTURE §24.3):**
  - The keys with `readable: true` are the type parameter `TReadable` of the state types. `ctx.state.readable` is `IView<Pick<S, TReadable>>`. `defineUnit` and `defineSubsystem` infer it from the policy.
  - When an author gives the keys by hand, the type of the policy requires `readable: true` for each of them, or the code does not compile. A readable key that the parameter leaves out is only hidden from the type: a check in both directions made the parameter invariant, so a definition no longer fitted the general type that the kernel takes. `defineSubsystem` infers the exact keys. The default is `never`.
  - `kernel.controls` has one property for each unit. A known unit (from the constructor, with its literal id) has `C | undefined`. A unit that the application declares for a later load has `?: C`.
  - `isControlInterface(value)` returns `value is C`.
- **Open questions:** None. The name is `TReadable`.
- **Files:** `packages/core/src/state/state.types.ts`, `packages/core/src/unit/unit.types.ts`, `packages/core/src/shared/kernel/kernel.types.ts`, `packages/platform/src/platform.ts`, the control types of every subsystem.

### CC-17: Storage backends that the caller supplies, and server backends

- **Source:** Issue 1. The owner confirmed it: "kindly add a 'server' implementation (or interface) for users who would want to use a file dir, a db and cloud".
- **Status:** Discretion, lower priority. The owner wrote on 2026-12-17: "Use your discretion." The team chooses the answers to the open questions. Record each choice in the ARCHITECTURE amendment. On 2026-12-23 the owner wrote: "This is currently non-essential and should be put on a lower priority." The item left M17, and it is not scheduled.
- **Summary:** Storage fails or does not fit on Node. The owner wants one interface. Call sites then use a file system, a real database or a cloud service in the same way, on Node, Bun or Deno.
- **Context:**
  - `IStorageBackend<TRaw>` already exists (`packages/storage/src/types.ts`, about line 557).
  - The caller picks a backend by name: `backends: TBackendKind[]` (it includes `memory`). The caller cannot give a backend object.
  - The coordinator runs in a `SharedWorker` or `Worker` (`hosts` defaults to `['shared', 'virtual']`). Node has no `SharedWorker`.
  - The platform builds persistence with `createStatePersistence({ database })`, which takes an `indexedDB?: IDBFactory | null`. Its default is IndexedDB.
  - Crypto keys are guarded by `typeof indexedDB === 'undefined'`.
  - We believe that on Node the code falls back to memory instead of failing. **We did not run it.** The first task is to reproduce the owner's failure and to write down the exact error.
- **Required result:**
  - A public way to supply a backend: `backends` accepts an object that implements `IStorageBackend`, or a factory.
  - A way to supply the persistence store of the platform state.
  - A documented contract for a server backend. A reference implementation for a file directory. The contract is the same for a database and for a cloud object store.
  - The server backends are optional packages (for example `@webkrnl/storage-fs`). The core package does not import Node modules.
  - A test that runs the storage suite against a fake backend, to prove the contract.
- **Constraints:** The names of the existing backends must keep working.
- **Depends on:** CC-24 (the bindings pick the right backends for a runtime).
- **Our proposal for the open questions:** Ship the file directory backend first (`@webkrnl/storage-fs`), because it needs no outside service. Define the contract so that a database or a cloud object store implements the same interface. Run a server backend in the main thread of the server, because Node has no `SharedWorker`. Add a database and a cloud backend after the contract has a test suite.
- **Open questions:** None. The proposal above is the default until the owner changes it.
- **Files:** `packages/storage/src/*`, `packages/platform/src/platform.ts`, `packages/core/src/shared/kernel/kernel.types.ts` (`IStatePersistence`), `docs/ARCHITECTURE.md` §18.2.

### CC-18: Extra features for the pre-made subsystems

- **Source:** Issue 8.
- **Status:** Decided on 2026-12-23. Done on 2026-12-23 (M16).
- **Summary:** The pre-made subsystems do not accept extra features. The owner wants to add a custom online feature inside Global State.
- **Context:** `defineSubsystem` accepts `features?: readonly IUnitDefinition[]` (`packages/core/src/unit/unit.types.ts`, about line 305). `createGlobalState(options)` has no `features` option, and the other pre-made subsystems do not have one either. The notes app had to write a separate subsystem (`online-probe`) with its own scope, processor and worker.
- **Required result:**
  - Every `createX` function of a subsystem accepts `features` (and perhaps `processors`), and passes them on to `defineSubsystem`.
  - A feature can read the state of its parent and can set it, within rules that ARCHITECTURE §3.1 defines.
  - One documented example: the reachability probe of CC-15 as a feature of Global State.
- **Constraints:** A custom feature must not break the dependency graph. The kernel checks cycles as before.
- **Depends on:** Nothing. CC-15 uses it.
- **Owner answer (2026-12-23):** "No, this is an error. It can extend it with additional processors, states or features or turn it off completely." (The owner wrote "CC-10". The answer belongs to this question, because CC-10 has no open question of this kind.) So a feature cannot replace a built-in feature. The application can add features, which bring their own processors and state, and it can switch a built-in feature off with CC-11.
- **Design (ARCHITECTURE §24.5):** `withFeatures(definition, features)` in `@webkrnl/core`, and a `features` option in each `createX`. A feature with the id of a built-in feature throws `FeatureConflictError`. A feature reaches its parent through an optional dependency and `ctx.watch`.
- **Open questions:** None.
- **Files:** `packages/*/src/<subsystem>.ts`, `packages/core/src/shared/kernel/kernel.utils.ts`, `packages/platform/src/platform.ts`, `docs/ARCHITECTURE.md` §3.1 and §24.5.

### CC-19: Regroup the subsystems

- **Source:** Request.
- **Status:** Done (2026-12-24) as groups and members; the model stays open until pre-alpha (Q14). See ARCHITECTURE §26.3.
- **Summary:** The owner proposes four groups.

  | Group     | Subsystems                                                                                     |
  | --------- | ---------------------------------------------------------------------------------------------- |
  | State     | settings, global-state (maybe renamed to device, system or platform properties), storage, sync |
  | Security  | auth, crypto, consent                                                                          |
  | Branding  | analytics, design-system, translation                                                          |
  | Transport | hub, notification, realtime, queue, logger, network                                            |

- **Context:**
  - The 20 packages are published (0.1.0-rc.2). A package rename is a breaking change for each consumer.
  - The catalogue in `docs/ARCHITECTURE.md` §13 lists the subsystems in a flat table.
  - The Logger is in the Transport group in the proposal. It is not clear why. Analytics is in the Branding group.
- **Required result:** A decision on what a group is:
  1. only a part of the documentation (§13 and the READMEs),
  2. a folder level in the repository (`packages/state/storage`),
  3. an umbrella package that re-exports the members (`@webkrnl/transport`),
  4. a new scope or new package names.
     We recommend option 1 first, then option 3. Options 2 and 4 change the package paths and names.
- **Constraints:** None from the owner.
- **Depends on:** CC-14 (the repository move is the best moment for path changes). CC-14 is deferred, so this item waits for it, or the owner starts it without it.
- **Owner answers (2026-12-23):**
  - A group is an umbrella package that re-exports its members (option 3). The member packages stay.
  - Global State becomes "Device".
  - The Logger: the owner asked if a better group exists among the others. Our answer: Transport is the best of the four, because most of what the Logger keeps is the trail of each packet that the Queue and the Notification Center move. A fifth group for diagnostics, with the Logger and Analytics, fits better than any of the four. The owner chose the fifth group, `Diagnostics`.
  - The five groups:

    | Group       | Umbrella package       | Members                                            |
    | ----------- | ---------------------- | -------------------------------------------------- |
    | State       | `@webkrnl/state`       | Settings, Device (Global State), Storage, Sync     |
    | Security    | `@webkrnl/security`    | Auth, Crypto, Consent                              |
    | Branding    | `@webkrnl/branding`    | Design System, Translation                         |
    | Transport   | `@webkrnl/transport`   | Hub, Notification Center, Realtime, Queue, Network |
    | Diagnostics | `@webkrnl/diagnostics` | Logger, Analytics                                  |

- **Owner answer (2026-12-24):** "The package is the subsystem (unit) which becomes `@webkrnl/state` and 'device' (currently `@webkrnl/global-state`) is the name of a feature within said unit." A group is a unit, not only a package that re-exports its members.
- **Owner answers (2026-12-24, Q13):** all five groups are units, and every member is a feature of its group. Device, the Queue and the Notification Center keep the centralized rule: they cannot be disabled, and a group that holds one of them cannot be disabled or unloaded. The member packages merge into the group packages and are no longer published. The first boot after the change does not move the data of the old ids. The design is ARCHITECTURE §26.3.
- **Owner answer (2026-12-24, Q14, open):** the model of the owner is five subsystems whose features are the old subsystems, refactored. The code builds groups whose features are members (features with the scope, the `receive` and the address of a subsystem). The owner decided to continue with this code and to resolve the model during pre-alpha, before 1.0.

- **Open questions:** None. The rename to "Device" changes the package name, the unit id `global-state` and the names of the exports in 1.0: the work is in M19.
- **Files:** `docs/ARCHITECTURE.md` §13 and §14, `pnpm-workspace.yaml`, and every package if option 2 or 4 is chosen.

### CC-20: Measure the boot cost of each subsystem

- **Source:** Request.
- **Status:** Decided on 2026-12-23. The work is in M18.
- **Summary:** Collect real numbers for the time and the memory that each subsystem needs to start, on popular platforms.
- **Context:** The kernel moves a unit through `UNINITIALIZED`, `INITIALIZING`, `READY`. The time between the first two statuses is the boot time. The platform spawns workers (see the worker budget, ARCHITECTURE §8.5). Some browsers cannot start a shared worker, so the cost differs by browser.
- **Required result:**
  - A script that boots one subsystem alone, and then the whole catalogue. It records the time from the first call to `READY`, the time in each unit status, the number of workers and the heap size.
  - Targets: Chromium, Firefox, WebKit (desktop and mobile profiles), Node, Bun and Deno.
  - A table in the documentation, with the date, the version of the runtime and the machine. A budget that CI checks later.
- **Constraints:** Numbers from a developer machine are not enough for a budget. State the machine.
- **Depends on:** CC-13 (a CI runner), CC-24 (the server runtimes).
- **Owner answer (2026-12-23):** The gate metric is the 95th percentile of 30 runs.
- **Result (2026-12-24):** [`../BOOT-COST.md`](../BOOT-COST.md) has the first measurement, from CI machines (run 51568716126), for Node, Bun, Deno, Chromium, Firefox and WebKit (desktop and mobile). It found CC-36, CC-37 and CC-38. No budget is checked yet.
- **Open questions:** None.
- **Files:** `scripts/`, `docs/` (a new page).

---

## Level 4: Large

### CC-21: Refactor the repository to the `core` conventions

- **Source:** Request.
- **Status:** Done on 2026-12-17 (M15). Every package has role files, `I` and `T` names, named barrels, typed errors and its I/O in `*.io.ts`. ESLint enforces C-02, C-03, C-09 and C-13 in `packages/*/src` (`eslint.config.js`). Before: open. The work is in M15, the next milestone after CI (M14). The owner asked on 2026-12-17 when it is done: `core` is restructured and committed (CC-33), and the other 19 packages (for example `analytics`, which is still flat and uses names without the `I` and `T` prefixes) follow in M15, one package at a time.
- **Steps for each package (from the `analytics` pilot, 2026-12-17):**
  1. Keep the package flat when it serves one ARCHITECTURE section. Use module folders only for more than one section.
  2. Split the code into role files: `*.const.ts` (ids, defaults), `*.types.ts` (`I` and `T` names, and the internal views of other subsystems marked `@internal`), `*.error.ts` (a class for each thrown error, a subclass of the old built-in class so that `catch` code still works), `*.schema.ts` (`isX`, `assertX`), `*.utils.ts` (constructors and pure helpers), `*.io.ts` (`fetch`, beacons, page events, timers, each returning a cleanup function) and the main file.
  3. Replace `export *` in `index.ts` with named exports.
  4. Rename the consumers with the rename script (names imported from the package only), then fix what `tsc` still reports.
  5. Add tests for the new validators and errors, and an example for each new public function. Keep `pnpm check:structure`, `check:docs` and `check:examples` green.
- **Progress:**

  | Package         | State                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
  | --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
  | `core`          | Done (CC-33, CC-34). The I/O (timers, microtasks, the history check, the core count) moved to `shared/shared.io.ts` (then named `shared/io.ts`) and `processor/processor.io.ts` on 2026-12-17.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
  | `analytics`     | Done (2026-12-17): `IAnalyticsControl` and the other `I` names, `AnalyticsOptionsError`, `AnalyticsSendError`, `isAnalyticsEvent`, `isAnalyticsBatch`, `assertAnalyticsOptions`, `createBatch`, the `DEFAULT_*` constants, `analytics.io.ts`                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
  | `auth`          | Done (2026-12-17): 15 types renamed (`IAuthControl`, `IAuthOptions`, `TAuthStatus`, ...); `AuthNotSignedInError` and `AuthElevationUnavailableError` replace bare `Error`s in `elevate`; timers, the Web Lock and the default `fetch` in `auth.io.ts`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
  | `consent`       | Done (2026-12-17): 5 types renamed (`IConsentControl`, `IConsentRecord`, `TConsentChange`, ...); `ConsentCategoryError` (a `RangeError`) for unknown categories; no I/O of its own.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
  | `create`        | Done (2026-12-17): 3 types renamed (`TTemplate`, `IScaffoldOptions`, `IScaffoldResult`); `ScaffoldError` and `CreateUsageError` replace seven bare `Error`s; the file-system calls in `create.io.ts`; imports keep the `.ts` extension, because Node runs the CLI directly.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                         |
  | `crypto`        | Done (2026-12-17): 13 types renamed (`ICryptoControl`, `TKeyPurpose`, `IKeyRecord`, ...); `CryptoFormatError`, `KeyStoreClosedError`, `KeyMaterialError` and `CryptoProcessorError` replace eight bare `Error`s; the key database and the key URL in `crypto.io.ts`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
  | `design-system` | Done (2026-12-17): 12 types renamed (`IDesignSystemControl`, `IAppearancePreferences`, `IResolvedTheme`, ...); `DesignTokenError` and `AppearanceValueError` (both `RangeError`s) and `DesignSystemNotRunningError`; the browser defaults in `design-system.io.ts`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                 |
  | `global-state`  | Done (2026-12-17): 18 types renamed (`IGlobalStateControl`, `TPlatformStatus`, `ITabCounter`, ...); no thrown errors; the browser environment, Web Locks, channels, page events, `sessionStorage` and timers in `global-state.io.ts` (`createBrowserEnvironment` moved there and stays public); `DEFAULT_TAB_COUNT_INTERVAL_MS`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
  | `hub`           | Done (2026-12-17): 21 types renamed (`IWindowClient`, `IHubLink`, `THubPartition`, ...); `HubClientClosedError`, `HubScopeError` (a `TypeError`) and `HubConfigError` (a `RangeError`); `cookie.ts` and `link.ts` merged into `hub.io.ts`, with the timers of the client. Exception to C-09: `hubMain` in `page.ts` stays one self-contained function, because `renderHubPage` writes its source into the hub page.                                                                                                                                                                                                                                                                                                                                                                                                 |
  | `logger`        | Done (2026-12-17): 14 types renamed (`ILoggerControl`, `ILogEntry`, `ISanitizeOptions`, ...); no thrown errors and no I/O of its own (the sinks are passed in).                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
  | `network`       | Done (2026-12-17): 18 types renamed (`INetworkControl`, `IRequestConfig`, `THttpMethod`, ...); the typed errors already existed and moved to `network.error.ts` (from `errors.ts`); `fetch`, the timers and the online state of the browser in `network.io.ts`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                     |
  | `notification`  | Done (2026-12-17): 14 types renamed (`INotificationControl`, `ISubscriptionOptions`, `TCircuitStatus`, ...); the typed errors already existed; no I/O of its own.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                   |
  | `platform`      | Done (2026-12-17): 3 types renamed (`IPlatform`, `IPlatformOptions`, `IPlatformControls`); `PlatformUnitIdError` (a `RangeError`) for an app unit with the id of a subsystem; the IndexedDB check in `platform.io.ts`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              |
  | `queue`         | Done (2026-12-17): 13 types renamed (`IQueueControl`, `IDeadLetter`, `TRejectionReason`, ...); the typed errors already existed; the retry timer in `queue.io.ts`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
  | `realtime`      | Done (2026-12-17): 30 types renamed (`IRealtimeControl`, `TSocketFactory`, `IConformanceOptions`, ...); the root and `socket/` have their own role files; `SocketOperationError` replaces a bare `Error`; timers in `realtime.io.ts`, the WebSocket and the heartbeat timers in `socket/socket.io.ts`. Exception to C-09: `conformance.ts` (the entry `@webkrnl/realtime/conformance`, a tool for server teams) stays whole.                                                                                                                                                                                                                                                                                                                                                                                        |
  | `settings`      | Done (2026-12-17): 10 types renamed (`ISettingsControl`, `ISettingDefinition`, `TSettingValue`, ...); `SettingValueError` (a `RangeError`) replaces three bare `RangeError`s; no I/O of its own.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
  | `sync`          | Done (2026-12-17): 22 types renamed (`ISyncControl`, `IChange`, `TChangeState`, ...); `SyncNetworkUnavailableError` replaces a bare `Error`; the Web Lock, the timers and the browser state in `sync.io.ts`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
  | `translation`   | Done (2026-12-17): 24 types renamed (`ITranslationControl`, `IMessageCatalog`, `TMessageNode`, ...); `CatalogFetchError`, `LocaleTagError` (a `RangeError`) and `TranslationNotRunningError` replace bare errors; the browser languages, `fetch` and the start timer in `translation.io.ts`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                        |
  | `vue`           | Done (2026-12-17): 2 types renamed (`IWebKrnlPluginOptions`, `ITranslationLike`); `WebKrnlNotInstalledError` replaces a bare `Error`; no I/O of its own.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
  | `storage`       | Done (2026-12-17): 67 types renamed in the root and the five backends (`IStorageControl`, `ICollectionDefinition`, `TStorageRequest`, ...); ten typed errors replace about 45 bare `Error`s (`BackendNotReadyError`, `TransactionSettledError`, `CanonicalKeyError`, `StorageSetupError`, ...); `util.ts` is `storage.utils.ts` and `cache.util.ts` is `cache.utils.ts`. The I/O is in `storage.io.ts` (the coordinator workers, the change channel, the quota timer, Web Locks, the browser stores, the quota estimate and the stores of `createStatePersistence`) and in one I/O file for each backend: `idb.io.ts` (was `idb.utils.ts`), `cache.io.ts`, `opfs.io.ts` (now also the manifest, WAL and data-file calls) and `webstorage.io.ts`. A backend class works only on the handles that its I/O file opens. |

- **Summary:** The owner restructured `@webkrnl/core` into modules with role files and naming rules. Apply the same structure to all other packages, and update the docs.
- **Context:**
  - The target is in `old-docs/contr.md`, in the code of `packages/core/src` and in the skill (CC-06).
  - The new files in `core`: `*.types.ts`, `*.const.ts`, `*.utils.ts`, `*.error.ts`, `*.schema.ts`. A new `shared/` module holds `schema.ts`, `types.ts`, `utils.ts` and `kernel/`.
  - The work in `core` is not complete. Several files are still outside a role file.
  - The owner supplied a link to the conversation that led to this structure: https://claude.ai/share/a9427001-9cd3-4d4e-b947-d568027a2f68. Neither the agent nor the browser pane could read it (the page is rendered in the client). The owner then supplied its answers as three files (see CC-06).
- **Required result:**
  - The owner commits the work in `core`.
  - The decisions in `references/conflicts.md` of the skill are made.
  - Each package follows the rules, one package at a time, with the gate `pnpm check`.
  - README files, TSDoc `@see` links and EXAMPLES files are updated.
  - A lint rule (or a script) checks the rules that a machine can check.
- **Constraints:** Do not add a new package before this refactor ends, so that no code is written twice.
- **Depends on:** CC-07, CC-08.
- **Found while we checked the new rules (2026-12-17):**
  - Five barrels in `packages/storage/src/backends/{cache,idb,memory,opfs,webstorage}/index.ts` use `export *` at two directory levels below `src`. Rule C-03 allows it only at the root and one level below. Change them to named exports.
  - `packages/create/src/index.ts` exports `./scaffold.ts` with a file extension. The rule C-08 says no extension. Check if the Node type-stripping run of the scaffolder needs the extension before you change it.
  - `packages/storage/src/backends/opfs/opfs.io.ts` is the only `*.io.ts` file in the repository. Use it as the model for C-09. The I/O in `core` (`host.ts`, `worker.ts`, the transports) and in the other packages moves into `*.io.ts` files. (Done on 2026-12-17. ESLint now enforces C-09.)
- **Decided:** All code throws. Constants are `as const` tuples. Tests are in `test/` or `tests/`.
- **Decided (2026-12-17):** `export *` only in the root barrel and one level below `src` (C-03). All I/O code is in `*.io.ts`, and it returns cleanup functions where possible (C-09). A module-level `let` is allowed, but never exported. A getter and a setter give access (C-13). Region markers are not added yet (C-11). Validators are `isX` and `assertX` in `*.schema.ts` (C-05).
- **Open questions:** None. The owner decided C-06 and C-14 on 2026-12-23. A number with two or more digits follows the 4-places rule. The files with a descriptive name became module folders on 2026-12-23 (C-14).
- **Files:** `packages/*`.

### CC-34: No empty files, and an `EXAMPLES.md` in every source directory

- **Source:** The owner, 2026-12-17: "remove all empty directories/files i.e files with no non-comment code and ensure examples are using the correct names and are in each directory within every `src` dir".
- **Status:** Done for the whole repository on 2026-12-17. Only `core` had problems. `pnpm check:structure` (`scripts/check-structure.ts`) now enforces the rule in `pnpm check`, `pnpm verify` and CI. Each package that CC-21 restructures must keep it green.
- **What we did in `core`:**
  - Deleted 19 files that had only a `@fileoverview` block (for example `state/lifecycle.ts`, `state/view.ts`, `scope/wire.ts`, `unit/dependency.ts`, the root `backoff.ts`).
  - Moved the examples to the folders that now hold the code: views and the ring buffer to `state/`, backoff to `shared/`, the kernel boot and the failing feature to `shared/kernel/`.
  - Added `shared/EXAMPLES.md` (validators, `toPromiseOutcome`, `deepFreeze`), `shared/kernel/EXAMPLES.md` (`watchSignOut`), and to `unit/` the dependency graph and the transition table. The root `EXAMPLES.md` is now an index of the folders.
  - Corrected the old names in the README of `core` and the layout diagram in `src/index.ts`.
  - The coverage threshold of 100% now applies to `unit/unit.ts` (it pointed at deleted files). The coverage `include` now lists only `.ts` files, so `EXAMPLES.md` no longer causes parse errors. A new test covers the ten validators and `isOneOf`.
  - The example `global-state/tab-identity` failed when the machine was busy. It now waits up to 1 s for the reply of an open tab.
- **Summary:** A file that has only comments, and a directory that has no file, must go. Every directory under a `src` folder has an `EXAMPLES.md`. Its examples use the current names, and they cover the types, classes and functions that the restructure moved into that directory.
- **Context:** The restructure of `core` left files that hold only a `@fileoverview` block, for example `state/lifecycle.ts` and `processor/worker.ts` (now one re-export). `core/src/shared/kernel/` has no `EXAMPLES.md`, although the kernel moved there.
- **Required result:**
  - A check in `scripts/check-examples.ts` (or a new script) fails when a directory under `src` has no `EXAMPLES.md`, and when a `.ts` file has no code outside comments.
  - The examples of a directory cover its public members. The TSDoc `@see` links point to the right `EXAMPLES.md`.
  - `pnpm check:examples` passes.
- **Constraints:** A file that is a package entry point (`package.json` `exports`) stays, even if it only re-exports. Move its documentation to the place where the code now lives.
- **Depends on:** CC-21 for the packages other than `core`.
- **Open questions:** None.
- **Files:** `packages/*/src/**`, `scripts/check-examples.ts`.

### CC-22: Load a subsystem after the kernel starts

- **Source:** Issue 7.
- **Status:** Decided on 2026-12-23. Done on 2026-12-23 (M16).
- **Summary:** The kernel loads subsystems only in its constructor. The owner needs to load a subsystem later.
- **Context:** `new Kernel(subsystems, options)` (`packages/core/src/shared/kernel/kernel.ts`) builds the `DependencyGraph`, the runtimes and the start order once. The public methods are `start`, `stop`, `changePage`, `settled`, `unit`, `scopeOf`, `subscribers` and `broadcast`. There is no method to add a subsystem. `createPlatform` accepts `units` in its options, but only at creation.
- **Required result:**
  - `kernel.load(definition)` and `kernel.unload(id)`.
  - The graph is checked again on each load. A cycle or a missing required dependency makes the load fail with a typed error, and the kernel stays unchanged.
  - A unit that waits for a late-bound dependency is bound when the dependency loads. The sign-out wipe (ARCHITECTURE §5.1) and the scope rules apply to a loaded unit.
  - `platform.load(unit)` on top of it. A test loads a subsystem after boot and proves the ordering.
- **Constraints:** None from the owner.
- **Depends on:** CC-11 (same code), CC-21 if it moves the kernel files.
- **Owner answer (2026-12-23):** No. A loaded unit cannot replace a running unit with the same id.
- **Design (ARCHITECTURE §24.2):** The load throws `DuplicateUnitError` for an id that the kernel has, whatever its status. Unload first to replace a subsystem. One change from the required result above: a missing required dependency does not fail the load. The unit waits for it, as at construction, because the constructor and `load` must behave the same.
- **Open questions:** None.
- **Files:** `packages/core/src/shared/kernel/*`, `packages/core/src/unit/unit.ts`, `packages/platform/src/platform.ts`, `docs/ARCHITECTURE.md` §3.3, §7 and §24.2.

### CC-23: `@webkrnl/server-core`: a handler for the wire protocol

- **Source:** Request. The owner offered `@webkrnl/server-core` or `@webkrnl/global-core` as the name.
- **Status:** Decided on 2026-12-23. The work is in M18.
- **Summary:** A package that implements the server side of the Global wire protocol. It uses the web-standard `Request` and `Response`, and it has no dependency on a runtime. The runtime bindings (CC-24) use it.
- **Context:**
  - The protocol is in `docs/WIRE-PROTOCOL.md`. The server forwards each Global broadcast to the other connections of the same user, and it relays Window envelopes by window id. The envelope schema and the conformance fixtures are in `@webkrnl/core` and `@webkrnl/realtime/conformance`.
  - An in-memory server double exists in `scripts/test-ws-server.ts`. It is not published.
  - **A conflict with a decision:** PLAN question Q3 ("Reference server, or wire protocol only?") has the answer "wire protocol only". A published server handler changes that answer. The owner must update Q3 in `docs/PLAN.md`.
  - A `Request`/`Response` handler can serve the HTTP fallback. A WebSocket upgrade is not neutral: Node uses a library such as `ws`, Bun and Deno have their own APIs, and Cloudflare Workers uses `WebSocketPair`. Our design suggestion: the handler works on an abstract "connection" (`send`, `close`, `onMessage`), and the binding supplies the connection.
  - The fan-out needs a store of connections for each user. In one process, memory is enough. For many processes or for Workers, a shared store is needed (for example Durable Objects or a message bus). The handler needs a port for this.
- **Required result:** The package, with the port definitions, a memory implementation, tests that run the conformance fixtures against it, and documentation.
- **Constraints:** Follow the conventions of the skill. Return `Request`/`Response` objects only.
- **Depends on:** CC-21 (the structure).
- **Owner answers (2026-12-23):**
  - Question Q3 of the PLAN changes: the project publishes the server handler as well as the wire protocol.
  - The package name is `@webkrnl/server-core`.
  - Authentication: the handler has no fixed scheme. The application gives `authenticate(request)`, which returns the id of the user or `null` (no connection).
- **Open questions:** None.
- **Files:** a new `packages/server-core`.

### CC-24: Runtime bindings: Node, Workers, Bun, Deno

- **Source:** Request.
- **Status:** Decided on 2026-12-23. The work is in M18.
- **Summary:** One package per runtime connects `@webkrnl/server-core` to the server API of the runtime: `@webkrnl/node`, `@webkrnl/workers` (Cloudflare), `@webkrnl/bun` and `@webkrnl/deno`.
- **Context:** Each runtime has its own WebSocket upgrade, its own file and storage APIs and its own limits. These bindings are also where the Storage backends of CC-17 are chosen for a runtime. The JSR settings of each package must list the runtimes (an owner step in the JSR web interface, because JSR has no API for it).
- **Required result:** Four packages with a common test suite (the conformance fixtures). Each has a minimal example server.
- **Constraints:** The core packages do not import Node modules (CC-17).
- **Depends on:** CC-23, CC-17.
- **Owner answer (2026-12-23):** The packages are `@webkrnl/server-node`, `@webkrnl/server-workers`, `@webkrnl/server-bun` and `@webkrnl/server-deno`. The prefix groups them with `@webkrnl/server-core`.
- **Open questions:** None.
- **Files:** four new packages.

### CC-25: UI adapters: React, Svelte, Angular

- **Source:** Request.
- **Status:** Decided on 2026-12-23. The work is in M19.
- **Summary:** Adapters like `@webkrnl/vue` for React, Svelte and Angular.
- **Context:** `@webkrnl/vue` offers `useView`, a plugin (`createWebKrnl`), `usePlatform`, `useUnit`, `useT` and a `vue-router` route source. The `View` contract (`subscribe` and `getSnapshot`) fits `useSyncExternalStore` in React. Svelte can use a store wrapper. Angular can use signals. The PLAN names React, Vue, Svelte and Astro for the alpha validation (PLAN §4.2). It does not name Angular.
- **Required result:** Three packages, `@webkrnl/react`, `@webkrnl/svelte` and `@webkrnl/angular`, each with a route source for the router of the framework, tests and examples. Update PLAN §4.2 to match.
- **Constraints:** Framework imports are only allowed in the adapter packages.
- **Depends on:** CC-21. CC-31 adds the matching templates.
- **Owner answer (2026-12-23):** Support the Angular majors that Angular itself supports on the day the work starts.
- **Open questions:** None.
- **Files:** three new packages.
- **Result (2026-12-24):** `@webkrnl/react`, `@webkrnl/svelte` and `@webkrnl/angular` exist (ARCHITECTURE §26.1), each with a route source, tests, examples and a README. On 2026-12-24 Angular supported v22 (active) and v21 (LTS until 2027-06), so the peer range is `^21.0.0 || ^22.0.0`. No adapter imports a router: React reads the shape of a data router, Svelte takes `afterNavigate` of SvelteKit, and Angular takes the token of its `Router`. The React tests run in the browsers, because subscriptions need a DOM. The Svelte tests compile a component with `svelte/compiler` and render it on the server, because the context of Svelte exists only while a component initializes. The Angular tests use an environment injector, without the Angular compiler. PLAN §4.2 names Angular now.

### CC-26: The "bible": primitives, conventions and cookbooks

- **Source:** Request. The owner compares it to the JVM and JRE documentation.
- **Status:** The Markdown is written (2026-12-24): `docs/bible/`. The site waits for the generator of the owner (see the owner answer of 2026-12-24).
- **Summary:** A reference for every primitive of the platform, every convention and a set of recipes.
- **Context:** Today the knowledge is in ARCHITECTURE (the design), the READMEs (the use), the TSDoc blocks (the API) and the EXAMPLES files (the recipes). There is no single entry that links them and that names every term in one place.
- **Required result:** A new `docs/bible/` (name to decide) with three parts. Primitives: unit, view, packet, scope and processor. Conventions: the content of the skill, for a reader who is not an LLM. Cookbooks: tasks such as "run a processor in a worker" and "add a subsystem". Each recipe has runnable code that `check:examples` runs.
- **Constraints:** STE prose. Examples follow `EXAMPLES-FORMAT.md`.
- **Depends on:** CC-21 (the final names).
- **Owner answer (2026-12-23):** Not decided yet. The owner will use a documentation generator that is more robust than the current one, and a CI/CD pipeline that updates the site after CI is green.
- **Owner answer (2026-12-24):** The generator is the owner's own, which is in development. It uses `@webkrnl/platform` and other packages, so it is finished and put in the pipeline when WebKrnl is ready for production. The Markdown of `docs/bible/` comes first.
- **Open questions:** None.
- **Files:** `docs/`.

### CC-27: WebTransport

- **Source:** Unimplemented work. Also an item of M12 (Upcoming).
- **Status:** Pending (owner, 2026-12-23). Do not start.
- **Summary:** A second protocol for `@webkrnl/realtime`, beside the socket.
- **Context:** ARCHITECTURE §19.4 says that the protocol of Realtime is pluggable. WebTransport needs a server with HTTP/3. We did not check the support of each browser and of each server runtime.
- **Required result:** A proposal that lists the browser support, the server support, the fallback to the socket and the effect on the wire protocol. Then the implementation.
- **Constraints:** The owner did not start M12 yet.
- **Depends on:** CC-23 and CC-24 (a server that speaks it).
- **Open questions:** Does the protocol need a new framing, or does the same envelope go over streams? The owner keeps the item pending (2026-12-23).
- **Files:** `packages/realtime/`, `docs/WIRE-PROTOCOL.md`.

---

## Level 5: Advanced

### CC-28: WebRTC

- **Source:** Unimplemented work. The owner asked that it be explicit and separate from WebTransport.
- **Status:** After 1.0. On 2026-12-26 the owner started it as a part of CC-29 (data channels first, media later), and suspended both until after the 1.0 release. It was pending from 2026-12-23.
- **Summary:** Peer connections for `@webkrnl/realtime`.
- **Context:** WebRTC needs a signaling channel, ICE with STUN and TURN servers, and (for media) permissions. The signaling channel can be the Global transport. Many networks need a TURN relay, so a peer connection does not always avoid a server. The PLAN lists WebRTC in M12 as its own item, with its own design pass.
- **Required result:** A design document, a spike (two tabs, then two devices), then a feature of `realtime` with its own tests.
- **Constraints:** Not part of the WebTransport item.
- **Depends on:** CC-23 for signaling, CC-29 for the wider design.
- **Owner answer (2026-12-26):** Data channels first, as the peer transport of CC-29 (ARCHITECTURE §27). Media later, with its own design.
- **Open questions:** None before the work after 1.0.
- **Files:** `packages/transport/src/realtime/`, ARCHITECTURE §27.

### CC-29: Device-to-device communication without a server

- **Source:** Unimplemented work. The owner wants an advanced milestone for direct communication between devices without an intermediary server, like a video call product.
- **Status:** After 1.0. The spike is done, and the design is in ARCHITECTURE §27 (2026-12-26). The same day, the owner answered its questions and suspended the plan and the implementation until after the 1.0 release. ARCHITECTURE §27.11 lists the steps to continue.
- **Summary:** Let devices talk to each other, with no application server in the path of the data.
- **Context:**
  - The owner knows that browsers can connect peer to peer, and that other physical links exist (Bluetooth, USB and similar). The owner named `trystero`, `peerjs` and `yjs` as rough examples.
  - From our knowledge (**check each point before design**): these libraries still use a service for the first contact (signaling). `trystero` uses public relays (BitTorrent trackers, Nostr or MQTT, depending on the strategy). `peerjs` uses a PeerServer. `yjs` is a data-sync library (a CRDT) that has several network providers, among them a WebRTC provider. A video-call product uses signaling servers and, often, relay servers. "No server" therefore means "no server that you must run for the data".
  - The browser APIs for Bluetooth, USB and serial links (Web Bluetooth, WebUSB, Web Serial) are not available in every browser. We believe that Chromium has them and that Safari does not. Check this.
- **Required result:** A research spike, in the style of the M5 spike: a short experiment and a `FINDINGS.md`. Then an ARCHITECTURE amendment. It adds a peer transport to the Global scope (the devices of the user). It covers discovery, authentication of a peer and the sync of state between peers.
- **Constraints:** None from the owner.
- **Depends on:** CC-28, CC-23.
- **Owner answer (2026-12-23):** A CRDT is an optional feature (for example on `yjs`), not a part of the platform.
- **Result (2026-12-26):** [`spikes/m20-peer/FINDINGS.md`](../../spikes/m20-peer/FINDINGS.md).
  - A WebRTC data channel is the only path from one browser to another in Chromium, Firefox and WebKit. The device APIs (Web Bluetooth, WebUSB, WebHID, Web Serial) connect a browser to a peripheral. Firefox has Web Serial since 151, and WebKit has none of them.
  - With no ICE server, the channel opened between two browser processes in every pair of the three engines, when each device could resolve the address of the other. Playwright's WebKit on Linux did not resolve the mDNS names, and connected with plain addresses.
  - A signed SDP stops a relay in the middle: a changed fingerprint never connected. A wire envelope crossed unchanged and valid.
  - The checked facts changed two points of the context above: the default of `trystero` is now Nostr (it was BitTorrent), and Firefox has Web Serial.
- **Owner answers (2026-12-26):** ARCHITECTURE §27.7.
  - Trust on first use, and a short code that the user compares ("Some auth is necessary"). A short code is enough with a commitment step and six digits (§27.9).
  - Both paths are the default. A mode with no server for the data must also be available, where it is possible. The modes `peer` and `local` are possible, with limits (§27.10).
  - This work starts CC-28.
  - The plan and the implementation wait until after the 1.0 release.
- **Open questions:** None before the work after 1.0.
- **Files:** `spikes/m20-peer/` (the spike, the results, `FINDINGS.md`), ARCHITECTURE §27, and the input `spike` of `ci.yml`, which runs a spike on Linux.

### CC-30: Framework wrappers: Express, Nest, Next

- **Source:** Request.
- **Status:** Open.
- **Summary:** Server framework wrappers: `@webkrnl/express`, `@webkrnl/nest` and `@webkrnl/next`.
- **Context:** Next route handlers already use the web-standard `Request` and `Response`, so that wrapper can be thin. Express wraps the Node binding. Nest needs a module and a gateway.
- **Required result:** Three packages with examples and the conformance fixtures as tests.
- **Constraints:** The framework imports only live in the wrapper packages.
- **Depends on:** CC-23, CC-24.
- **Open questions:** None yet.
- **Files:** three new packages.

### CC-31: The scaffolder gets `--server` and `--platform`

- **Source:** Request.
- **Status:** Decided on 2026-12-23. The work is in M19.
- **Summary:** Today `npm init @webkrnl <name> -- --template vanilla|vue` makes a client. The owner wants, for example, `--template react --server nest --platform workers`.
- **Context:** `@webkrnl/create` has two templates in `packages/create/templates` (`vanilla`, `vue`) and a `shared` folder. The generated tests are part of the gate (ARCHITECTURE §22.6).
- **Required result:** New options. A template for each UI adapter (CC-25). A server template for each wrapper and each runtime (CC-24, CC-30). A gate test for each supported combination.
- **Constraints:** The matrix grows fast. Define the supported combinations.
- **Depends on:** CC-24, CC-25, CC-30.
- **Owner answer (2026-12-23):** The command stays `npm init @webkrnl`. `@webkrnl create` was a typo.
- **Open questions:** None.
- **Files:** `packages/create/`.

### CC-32: A reference application: federated, multi-tenant, on AWS

- **Source:** Request. A very advanced template that proves a self-contained application (backend and frontend) can run on the platform.
- **Status:** Decided on 2026-12-23. The work is in M20.
- **Summary:** The scope that the owner proposed:
  - federated sign-in (Twitter, Facebook, Google, Amazon, LinkedIn, Apple),
  - corporate accounts with data tenancy,
  - profile sync,
  - permissions (keys), roles (provisional access) and access profiles,
  - elevations and delegations (based on action and on time),
  - AWS infrastructure and deployment.
- **Context:** `@webkrnl/auth` already has handlers, tokens, refresh, elevation and permissions (ARCHITECTURE §19.2). WebAuthn, Credential Management and FedCM are held back in M12 as bigger items. We recommend that the first slice is small: one sign-in provider, one tenant, one role, and a deployment to one AWS service. This is an opinion. The owner decides.
- **Required result:** A repository (or a folder of `templates`) with a client, a server and the infrastructure code. It also has a test that runs the whole flow. Each additional provider and role is a slice after that.
- **Constraints:** None.
- **Depends on:** CC-23, CC-24, CC-30, CC-31, CC-17.
- **Owner answer (2026-12-23):** The application is in a separate repository, and it uses the AWS SDK for TypeScript (the AWS SDK for JavaScript v3, which has TypeScript types).
- **Owner answer (2026-12-26):** The repository is a pnpm monorepo. Its working name is `webkrnl-refapp`, a stand-in until the owner chooses the name.
- **Open questions:** None. (The SDK calls AWS services. It does not describe infrastructure, so the deployment is code on the SDK.)
- **Files:** a new folder.

### CC-35: Conformance rules for `core` and the major subsystems

- **Source:** Request (2026-12-23): "We need general conformance rules (like testing procedures and design patterns) for `core` and the major subsystems just before release of 1.0. These will help with independent verification and strengthen external testing."
- **Status:** Started on 2026-12-26. The work is in M21. It is the last milestone before the 1.0 release. Part 1 is done: the design (ARCHITECTURE §28), the rules of the kernel and of any unit in `docs/CONFORMANCE.md`, the suites of `@webkrnl/core/conformance`, the patterns, and the check `pnpm check:conformance`. The rules of the five groups come next.
- **Summary:** Written rules, with a test procedure for each rule, that say what a conforming kernel, unit and subsystem does. A team that did not write the code can then check a build, a fork or its own subsystem against the rules. Suites that a third party can run carry out the procedures.
- **Context:**
  - The project has conformance tests only for the wire: the fixtures of the envelope schema (`packages/core/test/wire-fixtures.spec.ts`), and the runner `@webkrnl/realtime/conformance`, which a server team runs against its own server (ARCHITECTURE §20.3).
  - The rules for units are prose in ARCHITECTURE §3 to §11 and §24. Each package tests its own behavior in `test/`. No document lists the rules with an id, and no suite runs them against any unit.
  - The milestone gates (M1 to M16) prove each capability once. They do not give a third party a way to repeat the proof.
  - The skill of the conventions and `pnpm check:*` check the structure of the source, not the behavior.
- **Required result:**
  1. `docs/CONFORMANCE.md`. Each rule has an id (for example `KRN-01`), a level (must or should), the text of the rule, the ARCHITECTURE section that it comes from, and a test procedure: the setup, the steps and the expected result.
  2. Rule groups for `core`: the lifecycle and its statuses, state and views (the identity of a snapshot, batches, serialization), the control interface, dependencies and late binding, load, unload and switch-off (§24), packets and scopes (the send rule, the trail), processors and hosts (failover, budgets), persistence (versions, restore) and the sign-out wipe (§5.1).
  3. Rule groups for the major subsystems. We propose the centralized ones (Global State, Queue, Notification Center), and Storage, Crypto, Network, Auth, Sync and Realtime.
  4. Design patterns: a short catalogue of the patterns that a conforming subsystem uses. Examples: the definition with `defineSubsystem`, `createControlInterface`, late binding with `ctx.watch`, `watchSignOut`, the I/O in `*.io.ts`, typed errors and the boundary validators. Each pattern says when to use it, and it shows one anti-pattern.
  5. Suites that a third party can run: `runUnitConformance(definition, options)` for any unit, and one suite for each major subsystem. They use `@webkrnl/core/testing`. They report each rule id with pass, fail or skip.
  6. Traceability: each rule has at least one test. A script fails when a rule id has no test.
- **Constraints:** A rule that does not need a browser runs in Node. A rule that needs a browser says so. Follow the conventions of the skill.
- **Depends on:** M16 (the kernel API is final for 1.0), CC-19 (the regrouped packages), CC-13 (CI runs the suites). The rules for storage backends that the caller supplies wait for CC-17, which has a lower priority.
- **Owner answers (2026-12-23):**
  - The major subsystems are the regrouped packages of CC-19: `@webkrnl/state`, `@webkrnl/security`, `@webkrnl/branding`, `@webkrnl/transport` and `@webkrnl/diagnostics`, with `core`.
  - The suites ship as an entry point in each regrouped package (`@webkrnl/<group>/conformance`) and in `core`.
  - The levels are "must" and "should" in lower case, with the meaning of RFC 2119.
- **Open questions:** None.
- **Files:** a new `docs/CONFORMANCE.md`, `packages/core/src/conformance/` (new), `packages/<major>/src/conformance/` (new), `scripts/` (the traceability check), `.github/workflows/ci.yml`.

---

## Suggested order

See the priority order at the top of this file. In short:

1. Make the build green (CC-33, the `core` part of CC-08, CC-07). Then the owner commits and pushes.
2. Add the CI jobs (CC-13).
3. Apply the conventions to every package (CC-21, CC-08, CC-09).
4. Then the kernel, reachability, storage, server, adapter and research items, in the order of PLAN M16 to M20.

The milestones of [`../PLAN.md`](../PLAN.md) follow this order.

### CC-36: The tab identity adds 100 ms to a boot

- **Source:** The boot cost of M18 (CC-20, [`../BOOT-COST.md`](../BOOT-COST.md), CI run 51568716126).
- **Status:** Done (2026-12-24), with the first option (the owner approved the fix of CC-36 and CC-37). See **Result**.
- **Summary:** In the browsers and in Deno, Global State is `INITIALIZING` for about 100 ms on each boot after the first load of a tab, and every unit waits for it.
- **Context:** `resolveTabIdentity` (`packages/global-state/src/tab-identity/tab-identity.ts`) reads the id of the tab from `sessionStorage`. A duplicated tab copies `sessionStorage`, so when an id is there, it asks the other tabs on a `BroadcastChannel` and sleeps `probeTimeoutMs` (100 ms) for an answer. A reload of a tab has an id, so it always waits.
- **Required result:** The boot does not wait for the probe when no other tab can have the id. Our proposal: ask the Web Locks first. The tab count already holds the lock `platform:tab:<id>` for each tab (§21.5), so `navigator.locks.query()` tells at once whether a live tab uses the id. Use the probe only without Web Locks. A second option: give the stored id at once, and change it later if a tab answers (the state changes after `READY`).
- **Constraints:** A duplicated tab must still get a new id.
- **Open questions:** Can the id of a tab change after `READY` (the second option)? We recommend the first option, which keeps the id stable.
- **Files:** `packages/global-state/src/tab-identity/*`, `docs/ARCHITECTURE.md` §10.1.
- **Result (2026-12-24):**
  - The tab count is a feature that can be off, so the tab identity holds a lock of its own: `platform:tab-id:<id>`. The tab count does not count it. The identity releases the lock in `pagehide`, so the page can still enter the back-forward cache, and takes it again in `pageshow`.
  - A stored id whose lock is free is kept at once. A held lock means a duplicated tab, or a reload where the old page has not released its lock yet. Then the probe runs as before, and it now ends at the first answer. So the id stays stable, and a duplicated tab still gets a new id. Without Web Locks the probe runs for every stored id, as before.
  - `ITabIdentityOptions` has two new options for tests: `locks` and `page`.
  - A new e2e test (`packages/global-state/test/tab-identity.e2e.spec.ts`) reloads a real page 8 times, opens a duplicated tab, and opens a tab with `window.open`. CI runs it in the browser job. In WebKit 26.6 (desktop and mobile), each reload kept the id in 3 to 8 ms. With the old code, each reload took 105 to 114 ms. In WebKit the old page released its lock before the new page ran its script.
  - Deno has Web Locks too (the CI trace of CC-38 lists its `webLock` resources), so the boot loop on Deno should not wait either. The next measurement of the boot cost checks it.

### CC-37: Storage waits 5 s for the shared worker in WebKit

- **Source:** The boot cost of M18 (CC-20). The M10 gate shows it too: a test takes about 6.8 s in WebKit and 1 s in Chrome.
- **Status:** Done (2026-12-24). See **Result**.
- **Summary:** In WebKit (desktop and mobile emulation, on Linux and on Windows), Storage is `INITIALIZING` for about 5 010 ms on each boot, so the platform starts in about 5.4 s.
- **Context:** Storage tries the host `shared` first (`hosts: ['shared', 'virtual']`). The shared worker does not answer the `hello` of the handshake, so the host fails after `handshakeTimeoutMs` (5 000 ms, `packages/core/src/processor/processor.ts`), and Storage moves to `virtual`. We did not check Safari on a real device, and we did not find why the shared worker does not answer (a module shared worker, or the way the dev server serves it, are the first suspects).
- **Required result:** Find the cause in WebKit. Then either fix the shared worker, or detect early that it cannot start (an `error` event, a shorter handshake timeout for the first host, or a check of the support), so the boot moves to `virtual` at once.
- **Constraints:** The coordination of Storage between tabs stays where the shared worker works.
- **Open questions:** None. A test on a real Safari, on macOS and on iOS, is part of the work.
- **Files:** `packages/storage/src/*`, `packages/core/src/processor/*`, `packages/core/src/shared/hosts*`.
- **Result (2026-12-24):** The shared worker starts and answers in WebKit. The wait came from the key store:
  1. A WebKit shared worker cannot store a `CryptoKey` in IndexedDB. The write fails at once with `DataCloneError`, so on the first visit the worker refuses at once.
  2. After the first visit, the key database has keys. In a shared worker, a read of a stored `CryptoKey` never ends (`count()` answers, `getAll()` does not). The worker never answers the `hello`, and the host waits for the handshake timeout. A dedicated worker reads the same keys without a problem.
  3. The boot cost showed it because each boot used a new database name, so each boot started a new shared worker.
  - The fix is in `@webkrnl/crypto`: in a worker, `KeyStore.open` first writes a test key in a transaction that it aborts, before it reads. When the write fails, it throws `KeyStoreUnsupportedError`. It also closes the database when it fails. Storage and Crypto both use `KeyStore.open`, so both fail over at once. Crypto also had the wait, on each reload after the first visit, and the boot cost did not show it.
  - In WebKit, a boot of Storage now takes about 0.5 s (it was 5.4 s), and the catalogue about 0.9 s (it was 5.8 s), measured locally with WebKit 26.6 on Windows. The shared worker still costs about 0.2 to 0.4 s before the failover.
  - New browser tests in Crypto and Storage store the keys from the main thread, then start a new shared worker. They fail without the fix.
  - A test on a real Safari (macOS and iOS) is not done. Playwright WebKit is the engine of Safari, but not the same build.

### CC-38: The Deno process stays alive after `platform.stop()`

- **Source:** The boot cost of M18 (CC-20): the first run of the Deno job measured every case, and then the process did not end until the job was cancelled.
- **Status:** Done (2026-12-24). See **Result**.
- **Summary:** After `platform.stop()`, something that the platform started keeps the event loop of Deno alive.
- **Context:** The measurement now ends with `Deno.exit(0)`. Node and Bun end by themselves. The suspects are a worker that is not terminated, a `BroadcastChannel` that is not closed, or a timer without `unref`.
- **Required result:** Find what stays alive, and close it in the `stop` of its subsystem. A Deno test boots and stops the platform, and the process ends by itself.
- **Open questions:** None.
- **Files:** to find; first `packages/global-state`, `packages/crypto`, `packages/translation`.
- **Result (2026-12-24):**
  1. A Deno test with the sanitizers (`tests/deno/stop.deno.ts`) booted and stopped each case of the boot cost, and found no leak. So the cause was not an operation that a test starts.
  2. Each case then ran in its own `deno run` (`tests/deno/exit.deno.ts`). Only the Storage case, the Consent case and the catalogue did not end.
  3. The resources that Deno had open after the stop showed `MessageChannel` ports. The scheduler of `@webkrnl/core` (`createScheduler`) keeps one `MessageChannel` and listens on it. In Node it called `port.unref()` while idle. Deno has no `unref()` for a port, so a scheduler that ran one task kept the process alive. Storage runs its coordinator on the main thread in Deno, with a scheduler of its own, and the packets of Consent use the scheduler of the kernel.
  - The fix: the scheduler opens a channel when the first task waits, and closes it when the queue is empty. An idle scheduler holds nothing, in every runtime.
  - Also: `after` and `every` with `{ unref: true }` now call `Deno.unrefTimer` in Deno, as they call `unref()` in Node and Bun.
  - CI runs both Deno tests. Each case of the boot cost must end by itself within 30 s.

### CC-39: The catalogue boots slower in Chromium after CC-36, CC-37 and CC-38

- **Source:** The boot cost after the fixes (CI runs 51590283997 and 51655196557, [`docs/BOOT-COST.md`](../BOOT-COST.md), finding 4).
- **Status:** Open (2026-12-24).
- **Summary:** In Chromium, the 95th percentile of the catalogue went from 634 ms to 1455 and 1707 ms. The own init of Storage in the catalogue went from 199 ms to 635 and 1234 ms.
- **Context:** Storage alone, Crypto alone and Translation alone did not get slower, so the cost comes when they start together. WebKit, Firefox, Node and Bun did not get slower. The two runs after the fixes used another CI machine than the run before (an AMD EPYC 9V74, not an Intel Xeon 8370C). Two candidates:
  1. The check of CC-37: `KeyStore.open` in a worker writes a test key in a transaction that it aborts. The Crypto worker and the Storage worker can do it at the same time, on the same database.
  2. The order of the runs: before CC-36, each run waited 100 ms for Global State. Now a run can start before the previous run has closed its databases and its workers, so a new connection can wait for an old one.
- **Required result:** Find the cause with a CI run that changes one thing at a time (for example, a pause between the runs, or the check only in WebKit). Fix it, or record why the cost is in the measurement only. The catalogue in Chromium must come back to the cost before the fixes, without the 100 ms of Global State.
- **Open questions:** None yet.
- **Files:** `packages/crypto/src/keys/keys.ts`, `packages/crypto/src/crypto.io.ts`, `packages/storage/src/coordinator/coordinator.ts`, `tests/boot/boot.ts`.

### CC-40: The options of the platform, one key for each subsystem

- **Source:** The owner (2026-12-25): "The options of `IPlatformOptions` should be merged to form to 5 subsystems, retaining the names of their corresponding features".
- **Status:** Done (2026-12-25).
- **Summary:** `IPlatformOptions` had one key for each feature (`storage`, `auth`, `hub`, and 13 more). Now it has one key for each subsystem: `state`, `security`, `transport`, `diagnostics` and `branding`. In each key, the options of a feature keep the name of the feature.
- **Result (2026-12-25):**
  - `createPlatform({ state: { storage: false }, security: { auth: { handlers } }, branding: { translation: { ... } } })`. The defaults did not change.
  - Five new public types: `IPlatformStateOptions`, `IPlatformSecurityOptions`, `IPlatformTransportOptions`, `IPlatformDiagnosticsOptions` and `IPlatformBrandingOptions`. Each one has `features`, which the platform gives to `createX({ features })`.
  - The templates merge the options of the app with their own, one subsystem at a time: `state: { ...defaults, ...overrides.state }`.
  - It is a breaking change, and it ships with 1.0.
- **Files:** `packages/platform/src/platform.types.ts`, `packages/platform/src/platform.ts`, the templates, the adapters' docs and tests, `tests/boot/boot.ts`.

### CC-41: A canary build on GitHub after each push, not on npm or JSR

- **Source:** The owner (2026-12-25): a build that pnpm installs from GitHub, so that the generator of the documentation site (CC-26) can use the newest WebKrnl. The first version was a nightly. The owner then asked for a build after each change to `staging`, with the tags `<build-name>-<date-time>` and `<build-name>`, and without a strict publish process.
- **Status:** Done (2026-12-25).
- **Summary:** After each push to `staging` that changes what goes into a package, a workflow packs one tarball for each package, and attaches them to two prereleases: `canary-<date>-<time>` (it does not change) and `canary` (the newest build).
- **Decision:**
  - The name is "canary": the usual name of a build of each change in JavaScript projects. "Prerelease" is also true of a release candidate, and "edge" means an edge runtime (Cloudflare Workers) in this project.
  - `scripts/canary.ts` sets the version `<x.y.z>-canary.<date><time>`, and makes each dependency on another `@webkrnl` package a peer with the exact canary version. The app installs each `@webkrnl` package from the URLs of one release. A URL in the tarball does not work: pnpm 11 refuses a URL in the dependencies of a dependency (`blockExoticSubdeps`), also through `overrides`. A test on this computer installed the seven client packages from a local server with the default settings of pnpm, and booted the platform. A missing package fails the install, so two builds cannot mix.
  - `.github/workflows/canary.yml` type-checks, runs the Node tests, builds, packs and attaches the tarballs. A push of documentation only does not start it. One build runs at a time, and a newer push replaces a build that waits. It keeps the newest 20 dated canaries.
  - A push runs the workflow file of the pushed commit, so the workflow works before it is on `master`. It does not need CI: CI runs on demand only.
  - [`docs/CANARY.md`](../CANARY.md) tells you how to install a canary.
- **Files:** `scripts/canary.ts`, `.github/workflows/canary.yml`, `docs/CANARY.md`.

### CC-42: The runtimes of each package, for JSR

- **Source:** The owner (2026-12-25): which packages are for the web, Deno, Node, Bun, `workerd` and LLRT. JSR shows this data.
- **Status:** Done (2026-12-25). LLRT and the browser tests of three adapters stay open.
- **Summary:** JSR has a "Runtime compatibility" for each package, with five runtimes: browsers, Deno, Node.js, `workerd` and Bun. It is not in `jsr.json`. JSR sets it through its API.
- **Result (2026-12-25):**
  - `scripts/runtimes.ts` holds one record for each package: `true` when CI tests the package on the runtime, `false` when it cannot work there, `null` when nobody tested it. [`docs/RUNTIMES.md`](../RUNTIMES.md) has the table, made from the data. `pnpm check:runtimes` keeps the two the same, and CI runs it.
  - `node scripts/runtimes.ts jsr --apply` sets the data on JSR (`PATCH https://api.jsr.io/scopes/webkrnl/packages/<name>`). The owner runs it, with a token.
  - A new gate on Bun (`tests/bun/platform.bun.ts`): each boot case of the platform starts, each unit runs, and the platform stops. It is the evidence of the Bun column for `core`, the five groups and `platform`.
- **Open questions:**
  1. LLRT (AWS) is not a runtime of JSR. No package is tested on it. `core` and `server-core` are the first candidates, for a server on Lambda (CC-32 uses AWS).
  2. `@webkrnl/vue`, `@webkrnl/svelte` and `@webkrnl/angular` have no test in a browser yet. Their tests run in Node.
- **Files:** `scripts/runtimes.ts`, `docs/RUNTIMES.md`, `tests/boot/runtime-gate.ts`, `tests/bun/platform.bun.ts`, `.github/workflows/ci.yml`.

### CC-43: A README for each feature module

- **Source:** The owner (2026-12-25): "Each subsystem module needs it's own README.md e.g `transport/realtime`". The owner set it as "very low priority", and it "can be added after release".
- **Status:** Open. After the release.
- **Summary:** Each module of a feature (for example `packages/transport/src/realtime/`) gets its own `README.md`. Today the README of the package has a section for each feature.
- **Required result:** One `README.md` in each feature folder of the five subsystems. The README of the package links to them, and keeps only the overview. Do it after Q14 (pre-alpha), because the model can change the folders.
- **Files:** `packages/{state,security,transport,diagnostics,branding}/src/*/README.md`.

### CC-44: Fixes from the first run of the documentation generator

- **Source:** The owner (2026-12-26), with the report of the generator of the documentation site (CC-26), which builds the site from the source and from the canary.
- **Status:** Done (2026-12-26).
- **Summary:** The report had five items: broken TSDoc links, broken Markdown links, no git tag for the published release, no types for projects with `nodenext`, and the question of the version that names the site.
- **Decision:**
  - The TSDoc links name the current declarations (`TScope`, `IPacketEnvelope`, `IStateCell.update`, `ITransport`). A type parameter is written as code, because a generator cannot link it. `scripts/check-links.ts` (`pnpm check:links`, in `pnpm check` and CI) checks each relative Markdown link and the first name of each TSDoc link. It also found two member links without their class in `opfs.io.ts`.
  - `0.1.0-rc.2` came from `8f562ef`: npm has its change (the peer range `vue-router ^5.4.0` of `@webkrnl/vue`), and no commit came between it and the publish (2026-10-10, 19:44 UTC). It has the tag `v0.1.0-rc.2`. `node scripts/release.ts tag [--commit <sha>]` makes the tag of a release, and `docs/contributing.md` has the step.
  - TypeScript keeps the specifiers of the source in the declarations (`./packet.types`). `scripts/build.ts` now changes each relative specifier outside comments to the built file. A project with `module: nodenext` and `skipLibCheck: false` type-checks against the packed canary with no errors, and a `@ts-expect-error` line proves that the types are not `any`. `release.ts check` fails on a relative import without `.js` in `dist/*.d.ts`.
  - The site takes the version of the packages (`0.1.0-rc.2`). The root package is private, and its version stays `0.0.2` (docs/PLAN.md §4.1).
- **Files:** `scripts/build.ts`, `scripts/release.ts`, `scripts/check-links.ts`, `scripts/canary.ts`, the files with the links.
