# Lint and checks

## What runs today

`pnpm check` runs, in order: `typecheck`, `lint`, `format:check`, `check:docs`, `check:structure`, `check:examples`, `check:templates`, `test`. CI runs on a push to `master`, on pull requests and on a manual start (`workflow_dispatch`). It runs the same checks, the Node and browser tests, the Deno smoke tests, the type check of the scaffolder templates, the build and the release check (CC-03, CC-13). `check:templates` scaffolds each template with `--local`, installs it, and runs the `typecheck` script of the app.

Rules that `eslint.config.js` enforces now:

- Single quotes, semicolons, no trailing spaces, a final newline.
- `@typescript-eslint/consistent-type-imports` with separate `import type` lines.
- `import-x/order`: groups `builtin`, `external`, `internal`, `parent`, `sibling`, `index`, a blank line between groups, alphabetical inside a group.
- `import-x/no-duplicates`: one import statement for each module.
- `no-unused-vars` as a warning (an `_` prefix is exempt). `no-explicit-any` as a warning.
- In `packages/*/src` (enabled on 2026-12-17, after CC-21):
  - `no-restricted-syntax`: no `enum` (C-02), no default export, no `export let` (C-13), and no `export *` except in `src/index.ts` and `src/<folder>/index.ts` (C-03).
  - `no-restricted-globals` and `no-restricted-properties`: no I/O global outside an I/O file (C-09). See layout.md, "I/O files".
  - `no-restricted-imports`: no Node built-in except `node:path` and `node:url`, and no JSON or `resources/` file, outside an I/O file (C-09).
  - The I/O rules exempt `hub/src/page/page.ts` and `realtime/src/conformance/conformance.ts`. The constants `IO_GLOBALS`, `IO_FILES` and `IO_EXCEPTIONS` at the top of `eslint.config.js` hold the lists.

`pnpm check:docs` (`scripts/check-docs.ts`) checks the TSDoc of every public member, and a `@throws` tag on every function, method or constructor that has a `throw` (internal ones too).

`pnpm check:structure` (`scripts/check-structure.ts`) checks what ESLint cannot: no empty file or folder, an `EXAMPLES.md` in each folder under `src` (CC-34), no runtime code in a types file, no exported type outside a types file, and no import cycle between runtime files (C-14, layout.md, "Import cycles"). It also reports an exported array or object that is not frozen, an exported `Set` or `Map`, and a module-level array or object that is built at load time (C-06), and a source file whose name is not a role name of its folder (C-14).

Prettier owns the layout: single quotes, trailing commas, print width 100, two spaces, LF. Prettier also formats Markdown.

`.claude/**` and `packages/create/templates/**` are ignored by ESLint.

## Target rules (not enabled)

The three style documents of the owner contain an ESLint and an oxlint configuration for another repository. The rules below come from them. Read conflicts.md before you enable any of them.

| Rule                                                      | Needs the decision    |
| --------------------------------------------------------- | --------------------- |
| Ban literals outside `*.const.ts`                         | **Do not enable.** The owner chose the 4-places rule (C-06). A person checks it. `check:structure` checks frozen exports and lazy module values. |
| Ban `throw` in packages                                   | **Do not enable.** The owner decided that all code throws (C-01). |
| Ban framework imports outside adapter packages            | none (code agrees)    |
| Ban imports of `*.io.ts` from logic files                 | **Do not enable as written.** A main file must call its I/O functions. The rule makes sense only with ports passed as parameters, which the owner did not decide. |
| `import-x/no-cycle`                                       | **Not needed.** `check:structure` checks the C-14 rule. `no-cycle` ignores type-only imports and does not know the files without runtime code. |
| `jsdoc/require-*` rules (description, param, returns, example) | none. `check:docs` covers most of it. |
| `typescript-eslint` `strictTypeChecked`                   | none, but large       |
| `@typescript-eslint/consistent-type-definitions: type`  | **Do not enable.** It conflicts with the `I` interface convention (C-12). |

### Snippets from the style documents

The literal selector (every `Literal` except imports, exports, directives, JSX attribute values, `true`, `false` and `null`):

```ts
const LITERAL_SELECTOR = [
  'Literal',
  ':not(ImportDeclaration > Literal)',
  ':not(ExportAllDeclaration > Literal)',
  ':not(ExportNamedDeclaration > Literal)',
  ':not(ImportExpression > Literal)',
  ':not(ExpressionStatement[directive] > Literal)',
  ':not(JSXAttribute > Literal)',
  ':not([raw=/^(?:true|false|null)$/])',
].join('');
```

Structure bans:

```ts
const PACKAGE_STRUCTURE_BANS = [
  { selector: 'TSEnumDeclaration', message: 'Use an `as const` object in *.const.ts.' }, // C-02
  { selector: 'ExportAllDeclaration', message: 'Use named re-exports. Override this rule for the root barrel and for barrels one level below src.' }, // C-03
  { selector: 'ExportDefaultDeclaration', message: 'No default exports in packages.' },
  { selector: "ExportNamedDeclaration > VariableDeclaration[kind='let']", message: 'Do not export `let`. Export a getter and a setter.' }, // C-13
];
```

Apply `no-restricted-syntax` to `packages/**/src/**/*.{ts,tsx}` and switch the literal selector off for `*.const.ts`. In flat config, a later block replaces the rule for the files that it matches, so repeat the bans that must stay.

Check a rule with `npx eslint --print-config <file>` before you rely on it.

### Adopting the rules

1. Get the owner's answer for the conflict item.
2. Turn the rule on as a **warning** for one package. Fix that package.
3. Turn it on as an error for that package. Then repeat for the next package (CC-21).
4. Never turn a rule on for the whole repository in one pull request.

## What a person checks

The machine cannot check these. A reviewer does:

- Each file has the roles and the names of layout.md.
- Each non-cosmetic type has a constructor and a validator.
- A public type has optional keys.
- The `@example` blocks are real and useful.
- The prose follows ASD-STE100.
- The change keeps the public names of a published package.
