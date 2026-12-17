# Lint and checks

## What runs today

`pnpm check` runs, in order: `typecheck`, `lint`, `format:check`, `check:docs`, `check:examples`, `test`. CI runs only `typecheck`, `lint`, `format:check`, the Node tests and the browser tests, and only on pull requests (CC-03 and CC-13).

Rules that `eslint.config.js` enforces now:

- Single quotes, semicolons, no trailing spaces, a final newline.
- `@typescript-eslint/consistent-type-imports` with separate `import type` lines.
- `import-x/order`: groups `builtin`, `external`, `internal`, `parent`, `sibling`, `index`, a blank line between groups, alphabetical inside a group.
- `no-unused-vars` as a warning (an `_` prefix is exempt). `no-explicit-any` as a warning.

Prettier owns the layout: single quotes, trailing commas, print width 100, two spaces, LF. Prettier also formats Markdown.

`.claude/**` and `packages/create/templates/**` are ignored by ESLint.

## Target rules (not enabled)

The three style documents of the owner contain an ESLint and an oxlint configuration for another repository. The rules below come from them. Read conflicts.md before you enable any of them.

| Rule                                                      | Needs the decision    |
| --------------------------------------------------------- | --------------------- |
| Ban literals outside `*.const.ts`                         | C-06                  |
| Ban `throw` in packages                                   | **Do not enable.** The owner decided that all code throws (C-01). |
| Ban `enum` declarations (including `const enum`)          | C-02 is decided. Enable it after CC-08 removes the existing ones. |
| Ban `export *` except in the package root barrel and one directory level below `src` | C-03 is decided. Write the rule with a `files` override. |
| Ban default exports in packages                           | none (code agrees)    |
| Ban `export let` (module-level `let` is allowed)          | C-13 is decided. |
| Ban framework imports outside adapter packages            | none (code agrees)    |
| Ban imports of `*.io.ts` from logic files                 | C-09 is decided. Enable it after CC-21 moves the I/O code. |
| Ban Node built-ins outside `*.io.ts`                      | C-09 is decided. Enable it after CC-21. |
| Ban imports of `**/resources/**` and `*.json` outside io  | C-09 is decided. Enable it after CC-21. |
| `import-x/no-cycle`                                       | none (but `packet.const` and `packet.utils` form a cycle today) |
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
