# Contributing

This page tells you how to change WebKrnl. Read [`getting-started.md`](getting-started.md) first if you do not know the project.

## Set up

1. Install Node 24 and pnpm 11.
2. Run `pnpm install` at the root of the repository.
3. Run `pnpm check`. It runs the type-check, lint, format check, the docs check, the examples check, the type check of the scaffolder templates and the tests.

Browser tests need Playwright browsers. Run `pnpm check:browsers` to see which browsers launch on your machine. Run a subset with `BROWSERS=chrome,edge pnpm test:browser`.

## Branches and pull requests

- `master` is the main branch. `staging` is the long-lived branch for work in progress.
- Open a pull request into `master`. CI runs on each pull request.
- `.github/CODEOWNERS` sets the reviewers.
- Dependabot opens weekly pull requests for dependencies. It groups the test tooling and the TypeScript tooling.

## Commit messages

Use the form `type(scope): subject`. Examples from the history:

```text
feat(release): add JSR publishing (jsr.json per package)
fix(release): pin workspace:* deps for jsr publish
chore(release): bump every package to 0.1.0-rc.1
docs(M11): add the socket module's EXAMPLES.md
```

Write the message in ASD-STE100 Simplified Technical English. Put the reason for the change in the body.

## Intent before code

Each milestone starts with documents. Amend ARCHITECTURE (and the proposal of the subsystem) first. Then write code. A difference between the code and the documents is a bug in one of them. The plan is in [`PLAN.md`](PLAN.md). The list of change items is in [`proposals/CHANGE-CATEGORIES.md`](proposals/CHANGE-CATEGORIES.md).

Use the issue templates in `.github/ISSUE_TEMPLATE` (`bug_report`, `chore` and `proposal`) to open an issue.

## Code conventions

The rules are in ARCHITECTURE §23 and in the project skill `.claude/skills/webkrnl-conventions/`. In short:

- A module is a folder with an `index.ts`. Its files are `<module>.types.ts`, `<module>.const.ts`, `<module>.utils.ts`, `<module>.schema.ts`, `<module>.error.ts` and `<module>.ts`. Create only the files that the module needs.
- An interface starts with `I`. A type alias or a generic parameter starts with `T`.
- A public type has optional keys. A private type can have optional values.
- A type that is not only cosmetic has a constructor and a validator.
- A string that has a meaning gets a name in `*.const.ts`.
- Use named exports in `index.ts`. Do not use `export *`.

## Documentation

- Every file starts with a `@fileoverview` block. Every declaration has a TSDoc block with `@summary` and `@description`. Every public member has its own block. `pnpm check:docs` finds the members that do not follow this rule.
- Each `src` folder that is the root of a package or a module has an `EXAMPLES.md`. The format is in [`EXAMPLES-FORMAT.md`](EXAMPLES-FORMAT.md). `pnpm check:examples` runs the examples.
- Write all prose in ASD-STE100 Simplified Technical English: documentation, READMEs, TSDoc, commit messages and error messages.
- Add a line to [`../CHANGELOG.md`](../CHANGELOG.md) for each change that a user can see. Add a paragraph to [`devlog.md`](devlog.md) when you learn something that the next person must know.

## Release

Only the owner publishes. A release changes the version of every package at the same time (fixed versioning).

```bash
pnpm release:check                          # one version, publishConfig, package contents
node scripts/release.ts sync                # GitHub Packages metadata
node scripts/release.ts sync --registry npm # npm metadata
node scripts/jsr.ts                         # JSR
```

After a publish, tag the commit of the release. The documentation of a release is built from its source, so each release needs a known commit:

```bash
node scripts/release.ts tag                 # the annotated tag v<version> at HEAD
git push origin v<version>
```

Use `--commit <sha>` when you published from an earlier commit. `0.1.0-rc.2` is the tag `v0.1.0-rc.2` (commit `8f562ef`).

Read the header of `scripts/release.ts` and `scripts/jsr.ts` before you run them.
