# Where the sources disagree

Written 2026-12-17. The sources are: **Code** (`packages/core/src`), **contr.md**, and the **style documents** of the owner (`restructuring.md`, `reinforced.md`, `schema-needed.md`, written for the repository `@games/*`). Priority when they disagree: code, then `contr.md`, then the style documents.

Every item is decided (2026-12-23). One reading of C-06 waits for the owner: whether a number with two or more digits must always be a constant (errors-and-literals.md).

Status: **Decided** means the repository already settles it, or the owner said so. **Open** means the owner must decide. Until then, use the **interim rule**. Do not change a package to the other side on your own. Record each decision here and in PLAN §6.

| ID   | Topic                     | Style documents say                                                  | Code says                                                                  | Interim rule                                                                                         | Status  |
| ---- | ------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- | ------- |
| C-01 | Error style               | Packages never throw. They return `Result<T, E>`. Only apps throw.   | Typed `Error` subclasses in `*.error.ts`, thrown. `destroy` throws.        | **Throw** typed errors. Never return `Result`. A function that can throw, assertions included, has `@throws <Error>`. `Result` is a choice of the application or the client. | Decided (owner, 2026-12-17) |
| C-02 | Enums                     | Ban `enum`. Use `as const` objects.                                  | `const enum` for small sets (`Importance`, `LogLevel`, `DependencyKind`). `as const` tuples for lists. | Use an `as const` tuple. Do not export it to the global scope. If it must be public, freeze it (`Object.freeze`). Put the run-time checks in `*.schema.ts`. Add no new `const enum`. Existing `const enum` declarations move to tuples in CC-08. | Decided (owner, 2026-12-17) |
| C-03 | `export *`                | Ban. Named re-exports only.                                          | `src/index.ts` and `shared/index.ts` use `export *`. Module barrels of `core` use named exports. In `storage`, five barrels two levels deep use `export *` (`backends/cache`, `idb`, `memory`, `opfs`, `webstorage`). | Use `export * from` only in the root barrel of a package (`src/index.ts`) and in a barrel that is one directory level below `src` (for example `shared/index.ts`). A deeper barrel uses named exports. A module barrel may use either at that level. | Decided (owner, 2026-12-17) |
| C-04 | File suffixes             | `*.util.ts` (singular), `*.error.ts`                                 | `*.utils.ts` (plural), `*.error.ts`. The one exception, `processor.errors.ts`, is renamed (2026-12-17). | Use `*.utils.ts` and `*.error.ts`. `processor.error.ts` is a defect (CC-07).                         | Decided |
| C-05 | Where validators live     | `isX` in `*.types.ts`. `*.schema.ts` only for resource shapes. A `Schema<T>` interface in a `shared` package. | `isX` and `canX` in `*.schema.ts`. `*.types.ts` has no runtime code. No `Schema<T>` interface. | Validators in `*.schema.ts`: `isX(x: unknown): x is T` and `assertX(x: unknown): asserts x is T`. `isX` returns a boolean. `assertX` throws. Write each with a `function` declaration. | Decided (owner, 2026-12-17) |
| C-06 | Literals                  | Allowed only in `*.const.ts`, including `0` and `1`. Test titles too. | Done on 2026-12-23: value lists by name (`namedValues`), frozen exports, lazy module values. | A string or single-digit literal stays in the code unless one value with one meaning is used in 4 or more places. Then it goes in a constant that groups the related values. Booleans stay. An exported array or object is frozen at compile time and at run time. A module-level array or object that is not exported is built on first use. The same for symbols and bigints. See errors-and-literals.md. | Decided (owner, 2026-12-23) |
| C-07 | Where tests live          | Colocated `*.spec.ts` next to the source.                            | `packages/<name>/test/` with `*.spec.ts`, `*.browser.spec.ts`, `*.e2e.spec.ts`. One colocated spec: `core/src/shared/utils.spec.ts`. | Put tests in `test/` or `tests/`. Move `core/src/shared/utils.spec.ts` there (CC-07).                | Decided (owner, 2026-12-17) |
| C-08 | Import extensions         | Relative imports end in `.ts`.                                       | No extension (`'./packet.types'`). All 151 relative imports in `core/src` have none. | No extension.                                                                                        | Decided (code) |
| C-09 | `*.io.ts` and ports       | Only `*.io.ts` does I/O. The core file takes ports as parameters. No Node built-ins elsewhere. | Done in CC-21 (2026-12-17): every package has its I/O in `*.io.ts` (`shared/io.ts` in `core`), and ESLint enforces it (lint.md). | All I/O code lives in `*.io.ts`. Where it is possible, an I/O function returns a cleanup function. Logic files do not call I/O directly. Old code moves in CC-21. | Decided (owner, 2026-12-17) |
| C-10 | Repository shape          | `apps/` and `packages/`; a `packages/shared` leaf package; adapters named `<pkg>-<framework>`. | Only `packages/`; shared code in `core/src/shared`; adapters named `@webkrnl/<framework>`. | Follow the repository.                                                                               | Decided |
| C-11 | Region markers            | `// #region` markers in a fixed order in each file.                  | None in the code.                                                          | Do not add region markers yet. | Decided: not yet (owner, 2026-12-17) |
| C-12 | `interface` or `type`     | Lint rule `consistent-type-definitions: type` (always `type`).       | `contr.md` and the code use `interface` with an `I` prefix for object contracts. | Use `interface` (`I` prefix) for object contracts, `type` (`T` prefix) for the rest. Do not enable the style documents' rule. | Decided (contr.md) |
| C-13 | Module-level `let`        | Banned.                                                              | A few exist (`let evaluates` in `processor.schema.ts`).                    | `let` at module level is allowed. Never `export let`. Export a getter and a setter (utility functions) instead. | Decided (owner, 2026-12-17) |
| C-14 | Cycles between files      | `import-x/no-cycle` is an error.                                     | Fixed on 2026-12-23: `core` had cycles through the `shared` barrel and between main and role files. No cycle is left. | A cycle is allowed only when at least one file in it has no runtime code (a pure types file). So exported types go in `*.types.ts`, which has no runtime code, and runtime code goes in the runtime files (`<name>.ts`, `.utils`, `.const`, `.schema`, `.error`, `.io`). `pnpm check:structure` enforces it (layout.md, "Import cycles"). | Decided (owner, 2026-12-23) |
| C-15 | JSDoc `@throws`           | None in packages (Result). `@throws` only in apps.                   | `@throws` is used.                                                         | Use `@throws <Error>` on each function or method that can throw, assertions included.                       | Decided (owner, 2026-12-17) |

## What agrees (no decision needed)

- Every file has a `@fileoverview`. Every declaration has `@summary`, `@description`, examples.
- `index.ts` is the only public entry. Named re-exports (module level). No default exports in packages.
- A module has `types`, `const`, `utils`, `error`, `schema` roles and one main file. Files are optional.
- No import of a framework outside adapter packages.
- Prose in ASD-STE100.
- Immutable data by default (`readonly`, frozen constants).
- A constructor and a validator for each non-cosmetic type (`contr.md` and the style documents agree).

## How to record a decision

1. The owner answers in chat or in the pull request.
2. Change the status to **Decided** and write the answer in the "Interim rule" cell.
3. Update the matching row in PLAN §6 (Q9 to Q11 are answered), and the lint table in `lint.md`.
4. Update the rule in SKILL.md and in ARCHITECTURE §23 if it changed.

## Not known

- The conversation that the owner linked (https://claude.ai/share/a9427001-9cd3-4d4e-b947-d568027a2f68) could not be read. The three style documents are its output. Any rule that only that conversation holds is missing here.
- The style documents describe a repository (`@games/*`) that we have not seen. A rule that only makes sense there (`apps/`, framework-owned files such as `page.tsx`) is recorded as C-10 and not applied.
