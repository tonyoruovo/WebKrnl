# The nightly build

The nightly build gives you the newest code of the branch `staging` before a release. It is not on npm or JSR. You install it with pnpm from the releases of this repository on GitHub.

> **Not supported.** A nightly can have breaking changes and bugs. Use it to try new code, or in a tool that must follow `staging` (for example the generator of the documentation site). Do not use it in production.

## What the workflow makes

Each night, `.github/workflows/nightly.yml` does these steps:

1. It checks out `staging`. When `staging` has no new commit since the last nightly, it stops.
2. It type-checks, runs the Node tests and builds. When a step fails, no nightly goes out.
3. It packs one tarball for each package with `scripts/nightly.ts`.
4. It attaches the tarballs and `manifest.json` to two prereleases:
   - `nightly-<date>`, for example `nightly-20261225`. It does not change. The workflow keeps the newest 14.
   - `nightly`. It moves to the newest build each night.

The version of each package is `<major.minor.patch>-nightly.<date>.<run>`, for example `0.1.0-nightly.20261225.7`.

## Install a nightly

The URL of a tarball is `https://github.com/tonyoruovo/WebKrnl/releases/download/<tag>/<file>`. The file name is the package name without `@`, with `-` in place of `/`: `webkrnl-core.tgz`, `webkrnl-platform.tgz`.

A client app needs the platform, `core` and the five subsystems:

```sh
pnpm add https://github.com/tonyoruovo/WebKrnl/releases/download/nightly-20261225/webkrnl-core.tgz \
  https://github.com/tonyoruovo/WebKrnl/releases/download/nightly-20261225/webkrnl-state.tgz \
  https://github.com/tonyoruovo/WebKrnl/releases/download/nightly-20261225/webkrnl-security.tgz \
  https://github.com/tonyoruovo/WebKrnl/releases/download/nightly-20261225/webkrnl-transport.tgz \
  https://github.com/tonyoruovo/WebKrnl/releases/download/nightly-20261225/webkrnl-diagnostics.tgz \
  https://github.com/tonyoruovo/WebKrnl/releases/download/nightly-20261225/webkrnl-branding.tgz \
  https://github.com/tonyoruovo/WebKrnl/releases/download/nightly-20261225/webkrnl-platform.tgz
```

Add an adapter from the same release, for example `webkrnl-vue.tgz`. A server on Node needs `webkrnl-core.tgz`, `webkrnl-server-core.tgz` and `webkrnl-server-node.tgz`. The release notes have these lines with the right date.

The rules:

1. Install every `@webkrnl` package that you need from the URLs of one release.
2. In a nightly, each `@webkrnl` dependency is a peer dependency with the exact nightly version. So you install each one yourself. For example, `@webkrnl/platform` needs `core` and the five subsystems, and `@webkrnl/express` needs `server-core` and `server-node`.
3. You do not change a setting of pnpm.

Why the peers: pnpm 11 refuses a URL in the dependencies of a dependency (`blockExoticSubdeps`), also through `overrides`. A URL that you install yourself is a direct dependency, and pnpm gives it to the peers of the other packages.

A missing package fails the install, because the nightly version is not on npm (`ERR_PNPM_FETCH_404`). This is on purpose. It stops a mix of two builds.

## The dated release or `nightly`

| Tag              | Use it when                                                      | With a lockfile                                                                                                |
| ---------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `nightly-<date>` | Always, when you keep a lockfile (an app, a tool, a docs build). | The install stays the same. To take a newer build, change the date in the URLs and run `pnpm install`.         |
| `nightly`        | A quick try without a lockfile, or a link to the newest build.   | The install keeps the build of the lockfile. `pnpm update` stops, because the checksum of the tarball changed. |

A test with pnpm 11 showed this. pnpm protects the lockfile against a tarball that changes behind the same URL, and `pnpm install --update-checksums` does not take the new build either.

`manifest.json` in each release has the version, the commit and the URL of each package.

## The generator of the documentation site

The generator uses the nightly, so the site shows the newest API. Give it the URLs of one dated release, and change the date when you want a newer build.

## Run the workflow by hand

GitHub knows a workflow only from the default branch (`master`). Until `nightly.yml` is on `master`, the schedule does not run, and `gh workflow run nightly.yml` does not find it. Until then, the owner starts a nightly through `ci.yml`, which calls `nightly.yml`:

```sh
gh workflow run ci.yml --ref staging -f nightly=true
```

This run makes only the nightly, also when `staging` has no new commit. It does not cancel a CI run of `staging`. When `nightly.yml` is on `master`, the schedule runs each night, and this works too:

```sh
gh workflow run nightly.yml --ref staging
```

Add `-f force=true` to build when `staging` has no new commit.

## Make a nightly on your computer

```sh
pnpm build
node scripts/nightly.ts pack --tag nightly-test --out nightly
```

The tarballs are in `nightly/`. `--base-url <url>` puts another URL in `manifest.json` and the release notes, for example a local server for a test. A test on Windows can serve `nightly/` on `127.0.0.1` and install from there.
