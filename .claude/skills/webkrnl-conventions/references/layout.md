# Layout

## The repository

```text
repo/
  packages/
    core/                    the kernel. No dependency on another @webkrnl package.
    <subsystem>/             one package for each subsystem (storage, sync, ...).
                             Peer dependencies on core and on the subsystems it needs.
    platform/                the only package with hard dependencies on subsystems.
    vue/ (react/, svelte/, angular/ planned)
                             UI adapters. Peer dependencies on core and platform, and on the framework.
    create/                  the scaffolder, and its templates in create/templates.
  docs/  old-docs/           documents. See docs/README.md.
  scripts/  tests/  spikes/  repository tools, cross-package tests, experiments.
  .claude/skills/            this skill.
```

Source: the `package.json` files of the packages (peer and hard dependencies) and ARCHITECTURE §14.

There is no `apps/` folder. The three style documents of the owner use `apps/` and `packages/`. The repository does not.

## Dependency direction

```text
adapters (vue, react, ...)  -->  platform  -->  subsystems  -->  core
                                                     |
                                                     v
                                  other subsystems (peer, required or optional)
```

- `core` imports no other `@webkrnl` package.
- A package imports another package only through its public barrel (its `exports` map).
- A module imports a sibling module through the `index.ts` of that module.
- No import cycle. A cycle between two modules is a defect.
- Framework imports (`vue`, `react`, ...) are allowed only in adapter packages and in templates.

## A package

```text
packages/<name>/
  src/
    index.ts                 the public barrel
    <name>.ts                the main factory or class (a flat package)
    <module>/                a module folder (see below)
    EXAMPLES.md              examples of the root of src
  test/                      tests of the package (decided: `test/` or `tests/`, conflicts.md, C-07)
  README.md  package.json  jsr.json  tsconfig*.json
```

A package stays flat (all files in `src/`) until it documents more than one numbered ARCHITECTURE section and more than one file serves only one of them (PLAN M11). Then each such section becomes a module.

## A module

A module is a folder with its own `index.ts`. Its files:

```text
<module>/
  index.ts                   named re-exports, @fileoverview block
  <module>.types.ts          interfaces (I...) and type aliases (T...)
  <module>.const.ts          constants: `as const` tuples and frozen tables
  <module>.utils.ts          constructors (createX, makeX) and helpers
  <module>.schema.ts         validators (isX, canX) and schemas
  <module>.error.ts          error classes
  <module>.ts                the main class or function
  EXAMPLES.md                runnable examples
  FIXES.md                   open fixes. Delete it when they merge.
```

Rules:

1. Create a file only when the module needs it. Do not create an empty file.
2. A file that nothing else in the package imports, and that no other file needs alone, stays flat at the root of `src/`. A folder for one file helps no reader.
3. A processor and its paired `*.worker.ts` entry are never separated.
4. The module name is the file prefix: `packet/packet.types.ts`.
5. A second file of the same role can use a descriptive name (`processor/budget.ts`, `host.ts`). Move it into a role file when the restructure of the package reaches it.

## What each file may import

| File          | May import                                                | Must not import                     |
| ------------- | --------------------------------------------------------- | ----------------------------------- |
| `index.ts`    | The files of its own folder                               | Other modules' internals            |
| `*.types.ts`  | `*.const.ts` (for derived types), other `*.types.ts`      | Runtime code (use `import type`)    |
| `*.const.ts`  | `*.types.ts`, and `*.utils.ts` for a constant built by a helper (the code does this in `packet.const.ts`) | Anything with a side effect |
| `*.utils.ts`  | `*.types.ts`, `*.const.ts`, `*.error.ts`, `*.schema.ts`   | I/O unless the module owns it       |
| `*.schema.ts` | `*.const.ts`, `*.types.ts`, `shared`                      | I/O, Node built-ins, frameworks     |
| `*.error.ts`  | `*.types.ts`, `*.const.ts`                                | Other code                          |
| `<m>.ts`      | All role files of the module, sibling modules             | Frameworks (outside adapter packages) |

Sources: the imports in `packages/core/src/*/` and the file role table of `reinforced.md`. A cycle between `*.const.ts` and `*.utils.ts` exists in `packet/` today. Avoid it in new code.

## I/O files (decided, enforced by lint)

The owner decided on 2026-12-17 (conflicts.md, C-09): all I/O code lives in `<module>.io.ts`. Where it is possible, an I/O function returns a cleanup function (a `TDisposer`), so the caller can undo what it started. I/O means the network, the file system, storage, timers, workers, DOM or window events, and every other effect outside the process.

CC-21 moved the I/O of every package into I/O files (2026-12-17). ESLint now enforces the rule (lint.md):

- A file outside an I/O file must not use an I/O global (timers, `queueMicrotask`, `fetch`, `navigator`, `indexedDB`, `caches`, Web Storage, workers, sockets, channels, `window`, `document`, `location`, `history`). It must not import a Node built-in other than `node:path` and `node:url`, a JSON file or a file in `resources/`.
- `crypto` (random ids) and `performance` (clock reads) are allowed everywhere, because they cause no effect outside the process.
- A logic file can call methods on a port that it receives or that an I/O function opened. For example, `IDBBackend` uses the `IDBDatabase` that `openDatabase` in `idb.io.ts` returns, and the RPC endpoint uses the `MessagePort` that its caller gives it.
- The I/O file of a module is `<module>.io.ts`. In the `shared/` folder of `core`, where the files have bare names, it is `io.ts`.
- Two files stay whole and are exempt: `hub/src/page.ts` (`renderHubPage` writes the source of `hubMain` into the hub page) and `realtime/src/conformance.ts` (a separate entry point for server teams).

The style documents also ask that logic files receive their ports as parameters. The owner did not answer that point, so treat it as a recommendation.

## `shared` in core

`packages/core/src/shared/` holds the helpers that every module uses: `types.ts` (generic types such as `TArray`), `utils.ts` (`pick`, `omit`, `deepFreeze`, `computeBackoff`, ...), `schema.ts` (`isPOJO`, `isNil`, `requireAll`, ...), and `kernel/` (the kernel). There is no separate `shared` package. Do not create one without the owner's decision.

## Exports

- Each package declares an `exports` map. A consumer imports from the package root, or from a declared entry (`@webkrnl/core/worker`, `@webkrnl/core/testing`).
- `index.ts` uses named exports. Use `export type { ... }` for types. `export * from` is allowed in only two places (decided, conflicts.md, C-03): the root barrel of the package (`src/index.ts`) and a barrel that is one directory level below `src`, such as `core/src/shared/index.ts`. A barrel two or more levels below `src` (for example `shared/kernel/index.ts`) uses named exports.
- Do not use default exports.
