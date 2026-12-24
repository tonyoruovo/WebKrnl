# The rules of the code

This page gives the rules of the source of WebKrnl in short form. The full rules, with the reasons and the cases where two sources disagree, are in the project skill [`.claude/skills/webkrnl-conventions/`](../../.claude/skills/webkrnl-conventions/SKILL.md) and in [ARCHITECTURE §23](../ARCHITECTURE.md#23-source-conventions).

## Layout

- The repository has `packages/<name>` only. The templates of the scaffolder are in `packages/create/templates`.
- A **module** is a folder in `src/` with its own `index.ts`. A package gets modules when it has more than one part of the design. Otherwise `src/` stays flat.
- `index.ts` exports names one by one. `export * from` is allowed only in the root `index.ts` of a package, and one folder below it.
- A relative import has no file extension (`'./packet.types'`). Another package is imported through its root only.
- Tests are in `test/` or `tests/` of the package, not next to the source.

## The files of a module

A module has only the files that it needs. Never create an empty file.

| File          | Holds                                                                         | Does not hold              |
| ------------- | ----------------------------------------------------------------------------- | -------------------------- |
| `*.types.ts`  | Interfaces (`I…`) and type aliases (`T…`)                                     | Code that runs             |
| `*.const.ts`  | Constants: `as const` tuples and frozen tables                                | Logic                      |
| `*.utils.ts`  | Constructors and helpers                                                      | Classes with state         |
| `*.schema.ts` | Checks (`isX`, `assertX`) and the schemas of data                             | I/O                        |
| `*.error.ts`  | Error classes with a readonly `name`                                          | Other code                 |
| `*.io.ts`     | Every effect outside the process: timers, the DOM, the network, files         | Pure logic                 |
| `<module>.ts` | The main class or function of the module                                      | Constants that others need |
| `EXAMPLES.md` | Examples that run (the format: [`EXAMPLES-FORMAT.md`](../EXAMPLES-FORMAT.md)) |                            |

A function in an I/O file that starts something returns the function that stops it.

## Names and types

- An interface starts with `I`. A type alias and a generic parameter start with `T`.
- A public type has optional keys (`name?: string`). A private type can have optional values (`string | undefined`).
- A type that is more than a label gets a constructor (`createX`) and a check (`isX`) that works like `instanceof`.
- Every string, number or table with a meaning is a named constant. The type comes from the constant.
- A subsystem uses `defineSubsystem` without type arguments, so the readable keys stay precise. Its `createX` takes a `features` option and wraps the definition in `withFeatures`. Its control comes from `createControlInterface`.

## Errors

- All code throws. An error is a class that extends `Error`, in `*.error.ts`, with a readonly `name`.
- A function that can throw has a `@throws` tag in its TSDoc.
- The packages do not return `Result` objects. The application chooses that style.

## Documentation

- Each file starts with a `@fileoverview` block. Each declaration, and each member of a public type, has `@summary`.
- A declaration that is not trivial has two `@example` blocks or more, in the form `Example N: <use case>`.
- All prose is in ASD-STE100 Simplified Technical English: short sentences, one instruction in each, the active voice, no semicolons.

## The checks

`pnpm check` is the gate. It runs:

| Script                 | Checks                                                        |
| ---------------------- | ------------------------------------------------------------- |
| `pnpm typecheck`       | TypeScript, strict                                            |
| `pnpm lint`            | ESLint, with the rules of the repository (`eslint.config.js`) |
| `pnpm format:check`    | Prettier                                                      |
| `pnpm check:docs`      | The TSDoc blocks and the `@throws` tags                       |
| `pnpm check:structure` | The layout of the modules and the roles of the files          |
| `pnpm check:examples`  | Each example runs, and prints its output block                |
| `pnpm check:templates` | Each template and server of the scaffolder                    |
| `pnpm test`            | The tests in Node                                             |
