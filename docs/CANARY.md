# The canary build

The canary build gives you the newest code of the branch `staging`, a few minutes after each push. It is not on npm or JSR. You install it with pnpm from the releases of this repository on GitHub.

> **Not supported.** A canary can have breaking changes and bugs. Use it to try new code, or in a tool that must follow `staging` (for example the generator of the documentation site). Do not use it in production.

A build of each change is a _continuous build_. "Canary" is the usual name of this channel in JavaScript projects. Each canary is a _prerelease_ on GitHub and in semver. A release candidate is a prerelease too, so the word "prerelease" alone does not identify a canary. This project does not use the name "edge", because an edge runtime (Cloudflare Workers) is a different thing here.

## What the workflow makes

After a push to `staging`, `.github/workflows/canary.yml` does these steps:

1. It starts only when the push changes what goes into a package: a file in `packages/` (but not in a `test/` folder), `scripts/build.ts`, `scripts/canary.ts`, `package.json`, `pnpm-lock.yaml`, `tsconfig.json` or the workflow. A push of documentation only does not make a canary.
2. It type-checks, runs the Node tests and builds. When a step fails, no canary goes out.
3. It packs one tarball for each package with `scripts/canary.ts`.
4. It attaches the tarballs and `manifest.json` to two prereleases:
   - `canary-<date>-<time>`, in UTC, for example `canary-20261225-143005`. It does not change. The workflow keeps the newest 20.
   - `canary`. It moves to the newest build.

Only one build runs at a time. When you push again during a build, the new push waits. A third push replaces the push that waits. So a fast series of pushes makes fewer canaries, but the last push always gets one.

The version of each package is `<major.minor.patch>-canary.<date><time>`, for example `0.1.0-canary.20261225143005`.

## Install a canary

The URL of a tarball is `https://github.com/tonyoruovo/WebKrnl/releases/download/<tag>/<file>`. The file name is the package name without `@`, with `-` in place of `/`: `webkrnl-core.tgz`, `webkrnl-platform.tgz`.

A client app needs the platform, `core` and the five subsystems:

```sh
pnpm add https://github.com/tonyoruovo/WebKrnl/releases/download/canary-20261225-143005/webkrnl-core.tgz \
  https://github.com/tonyoruovo/WebKrnl/releases/download/canary-20261225-143005/webkrnl-state.tgz \
  https://github.com/tonyoruovo/WebKrnl/releases/download/canary-20261225-143005/webkrnl-security.tgz \
  https://github.com/tonyoruovo/WebKrnl/releases/download/canary-20261225-143005/webkrnl-transport.tgz \
  https://github.com/tonyoruovo/WebKrnl/releases/download/canary-20261225-143005/webkrnl-diagnostics.tgz \
  https://github.com/tonyoruovo/WebKrnl/releases/download/canary-20261225-143005/webkrnl-branding.tgz \
  https://github.com/tonyoruovo/WebKrnl/releases/download/canary-20261225-143005/webkrnl-platform.tgz
```

Add an adapter from the same release, for example `webkrnl-vue.tgz`. A server on Node needs `webkrnl-core.tgz`, `webkrnl-server-core.tgz` and `webkrnl-server-node.tgz`. The notes of each release have these lines with the URLs of that release. The notes of `canary` also name the dated release of the same build.

The rules:

1. Install every `@webkrnl` package that you need from the URLs of one release.
2. In a canary, each `@webkrnl` dependency is a peer dependency with the exact canary version. So you install each one yourself. For example, `@webkrnl/platform` needs `core` and the five subsystems, and `@webkrnl/express` needs `server-core` and `server-node`.
3. You do not change a setting of pnpm.

Why the peers: pnpm 11 refuses a URL in the dependencies of a dependency (`blockExoticSubdeps`), also through `overrides`. A URL that you install yourself is a direct dependency, and pnpm gives it to the peers of the other packages.

A missing package fails the install, because the canary version is not on npm (`ERR_PNPM_FETCH_404`). This is on purpose. It stops a mix of two builds.

## The dated release or `canary`

| Tag                    | Use it when                                                      | With a lockfile                                                                                                |
| ---------------------- | ---------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------- |
| `canary-<date>-<time>` | Always, when you keep a lockfile (an app, a tool, a docs build). | The install stays the same. To take a newer build, change the tag in the URLs and run `pnpm install`.          |
| `canary`               | A quick try without a lockfile, or a link to the newest build.   | The install keeps the build of the lockfile. `pnpm update` stops, because the checksum of the tarball changed. |

A test with pnpm 11 showed this. pnpm protects the lockfile against a tarball that changes behind the same URL, and `pnpm install --update-checksums` does not take the new build either.

`manifest.json` in each release has the dated tag, the version, the commit and the URL of each package in the dated release. It is the same file in both releases of a build. `https://github.com/tonyoruovo/WebKrnl/releases/download/canary/manifest.json` always gives the newest build, so a tool can read the newest tag from it.

## The generator of the documentation site

The generator uses the canary, so the site shows the newest API. Give it the URLs of one dated release. To take a newer build, read the tag from the `manifest.json` of `canary`, and put it in the URLs.

## Make a canary again

A push starts the workflow. To build the same commit again, run the last canary run again:

```sh
gh run rerun <run-id>
```

`gh run list --workflow canary.yml` shows the run IDs. When `canary.yml` is on `master`, `gh workflow run canary.yml --ref staging` works too.

## Make a canary on your computer

```sh
pnpm build
node scripts/canary.ts pack --out canary
```

The tarballs are in `canary/`. `--stamp <yyyymmdd-hhmmss>` sets the date and time (the default is now, in UTC). `--base-url <url>` puts another URL in `manifest.json` and the release notes, for example a local server for a test.
