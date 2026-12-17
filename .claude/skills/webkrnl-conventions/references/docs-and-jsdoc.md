# Documentation

Three kinds of documentation live in the source tree: TSDoc blocks, `EXAMPLES.md` files, and `FIXES.md` files. Prose follows ASD-STE100 (use the `ste-writing` skill). Sources: PLAN principle 5, `docs/EXAMPLES-FORMAT.md`, `jsdoc.md` of the owner, and the code of `core`.

## TSDoc

### Every file

A file opens with a `@fileoverview` block. A barrel (`index.ts`) also does.

```ts
/**
 * @fileoverview
 * @module @webkrnl/core
 * @summary The public API of `@webkrnl/core`: the kernel every `@webkrnl/*` package builds on.
 * @description
 * What the file holds, what it is responsible for, how it fits the module.
 * @example
 * Example 1: What the exports are used for
 * ```ts
 * import { Kernel } from '@webkrnl/core';
 * ```
 * @author MathAid
 */
```

### Every declaration

Order of tags. Omit what does not apply.

1. `@summary` (required): one sentence.
2. `@description` (required): what it is, why it exists and when to use it, and (if needed) how.
3. `@example` (required for a non-trivial declaration): two or more. Each starts with a line `Example N: <use case>`, then a fenced block (`ts`, `tsx` or `js`).
4. `@template T Description.` for each type parameter.
5. `@param {Type} name Description.` No dash after the name. An optional parameter is `[name=default]`.
6. `@returns {Type} What is returned, and when.`
7. `@throws {ErrorClass} Reason.`
8. Footer: `@public`, `@internal`, `@deprecated`, `@note`, `@see {@linkcode Symbol}`, `@constant` (for a constant), `@author MathAid`.

A public member (property, method, accessor, constructor, constructor parameter property, interface member, enum member) has its own block with a `@summary`. A description on the parent does not count. `pnpm check:docs` finds the members that break this rule.

### Style

- Use `/** ... */`. Do not use `/* ... */` for documentation.
- Use a `//` comment only to explain a non-obvious step inside a function body. Do not repeat the TSDoc.
- Do not use double hyphens or em dashes in TSDoc. Use a comma, a colon or parentheses.
- Do not use emojis.
- Put a keyword or a value in backticks: `true`, `null`, `undefined`.
- Use `{@linkcode Symbol}` for the first mention of a project symbol in a block.
- Draw a diagram with printable ASCII only.
- Write for a reader who did not read the code. Name the real-world use in each example.

### Not used

- `// #region` markers. The style documents of the owner use them. The code of `core` does not (conflicts.md, C-11).

### `@throws`

All code throws (conflicts.md, C-01). Each function or method that can throw, including an assertion (`assertX`), has one `@throws {ErrorClass} Reason.` line for each error class. The style documents ask for no `@throws`. Ignore that rule.

## `EXAMPLES.md`

Each package root `src/` and each module folder has one. The format is in `docs/EXAMPLES-FORMAT.md`. Short version:

- One `#` title. Each example is a `##` section, with a marker `<!-- example id="<package>/<name>" runtime="any|browser|none" -->`.
- A code block `ts file=main.ts` (complete, type-checks, ends by itself), and a `text output` block with the exact console output.
- Imports only `@webkrnl/*` packages, files of the same example, and standard globals.
- Output is deterministic. Fix ids and time with the `ids` and `now` options.
- Run `pnpm check:examples`.

## `FIXES.md`

A temporary list of fixes that a pull request makes (a table: file, problem, fix). Delete it when the pull request merges. See `packages/core/src/processor/FIXES.md`.

## READMEs

- Each package has a `README.md`: purpose, installation and peer dependencies, entry points, usage, a **Sign-out** row (what the subsystem wipes), and the `Design:` link to ARCHITECTURE.
- A link to a document uses the paths of `docs/` (current) or `old-docs/` (the first release line).

## Other documents

- Change log: `CHANGELOG.md` at the root. The story: `docs/devlog.md`.
- A change that touches design starts with an ARCHITECTURE amendment (intent before code).
