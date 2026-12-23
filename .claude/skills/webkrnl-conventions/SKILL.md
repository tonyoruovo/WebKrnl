---
name: webkrnl-conventions
description: >
  Coding, naming, file and directory conventions of the WebKrnl monorepo (the `@webkrnl/*` packages).
  Use when you create or change a package, a module folder, a subsystem, a type, a constant, an error class,
  a barrel (`index.ts`), TSDoc, an `EXAMPLES.md` file or a lint rule, and when you review such a change.
  Also use it when you plan the refactor of a package to the `@webkrnl/core` structure.
  Do NOT use it for prose style alone (use the `ste-writing` skill) or for non-WebKrnl projects.
---

# WebKrnl conventions

This skill is the central file. It tells you the rules in short form and where to read the detail. The rules come from four sources, in this order of priority:

1. The code in `packages/core/src` (the restructure that the owner did in December 2026).
2. `old-docs/contr.md` (the owner's three rules on optional types, prefixes, and validators).
3. The three style documents of the owner: `restructuring.md`, `reinforced.md` and `schema-needed.md` (written for another repository, `@games/*`).
4. The older project documents: ARCHITECTURE §23 and PLAN principle 5 in `docs/`.

Where two sources disagree, the higher one wins, and the difference is in [`references/conflicts.md`](references/conflicts.md). Read that file before you make a decision on style. Do not decide a conflict by yourself: tell the owner.

## When you start

1. Find the package and the module that you change. Read its `index.ts` and its `EXAMPLES.md`.
2. Read the files of the module in this order: `*.types.ts`, `*.const.ts`, `*.schema.ts`, `*.utils.ts`, `*.error.ts`, then `<module>.ts`.
3. Copy the pattern that you find. Do not add a new pattern.
4. Run the checks of the checklist ([`references/checklist.md`](references/checklist.md)) before you say that you are done.

## The rules in short

### Layout (detail: [`references/layout.md`](references/layout.md))

- The repository has `packages/<name>` only (no `apps/` folder). Templates are in `packages/create/templates`.
- A **module** is a folder in `src/` with its own `index.ts`. A package gets modules when it documents more than one numbered ARCHITECTURE section. Otherwise `src/` stays flat.
- A module can have: `<m>.types.ts`, `<m>.const.ts`, `<m>.utils.ts`, `<m>.schema.ts`, `<m>.error.ts`, `<m>.ts`, `EXAMPLES.md`, `FIXES.md`. **Create a file only when the module needs it. Never create an empty file.**
- `index.ts` re-exports with named exports. `export * from` is allowed only in the package root barrel and in a barrel one directory level below `src`. It starts with a `@fileoverview` block.
- All I/O code is in `<module>.io.ts`, and an I/O function returns a cleanup function where possible. A module-level `let` is allowed, but never `export let`. Export a getter and a setter.
- A relative import has no file extension (`'./packet.types'`).
- Another package is imported through its barrel only.

### Names and types (detail: [`references/naming-and-types.md`](references/naming-and-types.md))

- An interface starts with `I`. A type alias and a generic parameter start with `T`.
- A **public** type has optional **keys** (`fn(optional?: string)`). A **private** type can have optional **values** (`string | undefined`).
- A type that is not only cosmetic gets a **constructor** (`createX`, `makeX`) and a **validator** (`isX`, `canX`) that works like `instanceof`.
- Every string, number or table that has a meaning is a named constant in `<m>.const.ts`. Derive the type from the constant.
- A subsystem (ARCHITECTURE §24): define it with `defineSubsystem` and let it infer the types (no explicit type arguments, or the readable keys are lost). Build the control with `createControlInterface`. Give its `createX` a `features` option, and wrap the definition in `withFeatures(..., options.features)`. Its return type is `ISubsystemDefinition<IXData, IXControl, <readable keys>, typeof X_ID>`, and `views.state` in the control type has the precise readable keys, never `Partial`.

### Files and roles

| File          | Holds                                                           | Does not hold                  |
| ------------- | --------------------------------------------------------------- | ------------------------------ |
| `*.types.ts`  | `I` interfaces and `T` aliases                                  | Runtime code                   |
| `*.const.ts`  | Constants as `as const` tuples and frozen tables                | Logic                          |
| `*.utils.ts`  | Constructors and helpers                                        | Classes with state             |
| `*.schema.ts` | Validators (`isX`, `canX`) and wire or resource schemas         | I/O                            |
| `*.error.ts`  | Error classes with a readonly `name`                            | Other code                     |
| `*.ts`        | The main class or function of the module                        | Constants that others need     |

### Errors (detail: [`references/errors-and-literals.md`](references/errors-and-literals.md))

- **All code throws.** Use typed error classes that extend `Error`, in `*.error.ts`. A function or method that can throw, including an assertion, has a `@throws <Error>` tag.
- Do not return `Result` objects. The application or the client chooses that style (decision of the owner, 2026-12-17). Ignore the `Result` rules in the style documents.
- Constants are `as const` tuples, not `const enum`. Do not export a tuple to the global scope. If it must be public, freeze it. The run-time checks are in `*.schema.ts`.
- A literal that has one meaning and is used in 4 or more places goes in a constant that groups the related values. Read a value list by name with `namedValues` (C-06). An exported array or object is frozen. A module-level value that is not exported is built on first use.
- A cycle of imports must go through a file with no runtime code (C-14). Types go in `*.types.ts`. A role file never imports the main file of its folder.
- Tests are in `test/` or `tests/` of the package, not next to the source.

### Documentation (detail: [`references/docs-and-jsdoc.md`](references/docs-and-jsdoc.md))

- Every file starts with a `@fileoverview` block. Every declaration has `@summary` and `@description`. A public member has its own block.
- A non-trivial declaration has at least two `@example` blocks, in the form `Example N: <use case>`.
- Write all prose in ASD-STE100 (the `ste-writing` skill).
- Each module folder has an `EXAMPLES.md` in the format of `docs/EXAMPLES-FORMAT.md`.

### Checks (detail: [`references/lint.md`](references/lint.md))

- `pnpm check` is the gate: type-check, lint, format check, `check:docs`, `check:examples`, tests.
- The lint rules of this repository are in `eslint.config.js`. The stricter rules from the style documents are a target, not a rule yet.

## Files of this skill

| File                                                                  | Read it to                                                      |
| --------------------------------------------------------------------- | --------------------------------------------------------------- |
| [`references/layout.md`](references/layout.md)                        | Place a file or create a module.                                |
| [`references/naming-and-types.md`](references/naming-and-types.md)    | Name a type, make a constructor and a validator.                |
| [`references/errors-and-literals.md`](references/errors-and-literals.md) | Write an error class, or move a literal to a constant.       |
| [`references/docs-and-jsdoc.md`](references/docs-and-jsdoc.md)        | Write TSDoc, `EXAMPLES.md` and `FIXES.md`.                      |
| [`references/lint.md`](references/lint.md)                            | Know what a machine checks, and the target rules.               |
| [`references/conflicts.md`](references/conflicts.md)                  | See where the sources disagree, and what we chose for now.      |
| [`references/checklist.md`](references/checklist.md)                  | Check a new module or a review.                                 |

## Stop and ask when

- A rule in `conflicts.md` has the status "Open" and your change depends on it.
- A change breaks a public name of a published package (`0.1.0-rc.2`).
- You need to touch files that the owner has not committed (the restructure of `packages/core/src` was in the working tree on 2026-12-17).
