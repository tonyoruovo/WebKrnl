# @webkrnl/create

> **Release candidate (`0.1.0-rc.2`).** Published to [GitHub Packages](https://github.com/orgs/webkrnl/packages/npm/package/create) and [JSR](https://jsr.io/@webkrnl/create).

The **scaffolder** of WebKrnl. `npm init @webkrnl <folder>` writes an app that boots WebKrnl, with generated tests. It has no dependencies.

```bash
npm init @webkrnl shop                          # Vue 3, vue-router, @webkrnl/vue
npm init @webkrnl notes -- --template vanilla   # TypeScript only
npm init @webkrnl board -- --template react     # React 19, React Router, @webkrnl/react
npm init @webkrnl chat -- --template svelte     # Svelte 5, @webkrnl/svelte
npm init @webkrnl desk -- --template angular    # Angular 22, the Angular CLI, @webkrnl/angular
npm init @webkrnl shop -- --server express      # a Vue app and an Express server in server/
npm init @webkrnl edge -- --template react --server plain --platform workers
```

Design: [ARCHITECTURE §22.4](../../docs/ARCHITECTURE.md#224-the-scaffolder-webkrnlcreate) and [§26.2](../../docs/ARCHITECTURE.md#262-the-scaffolder-cc-31).

## Templates

| Template        | What it has                                                                                                                              |
| --------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `vue` (default) | Vue 3 with `<script setup>`, vue-router, `createWebKrnl` (Page scope follows the router), `useT`, `useUnit`, `useView`; `vue-tsc`        |
| `vanilla`       | TypeScript and the DOM only: the page reads WebKrnl views and renders again when they change. It proves that the core needs no framework |
| `react`         | React 19 with a React Router data router, `<WebKrnlProvider>` (Page scope follows the router), `useT`, `useUnit`, `useView`; `tsc`       |
| `svelte`        | Svelte 5 with runes, `setPlatform`, `translator`, `unitStore`, `viewStore`; `svelte-check`. Without SvelteKit, so it has no router       |
| `angular`       | Angular 22 (zoneless) with the Angular CLI, the Angular Router, `provideWebKrnl`, `injectT`, `injectUnit`, `viewSignal`; `ng build`      |

The four Vite templates have the same files. The `angular` template has the files of the Angular CLI (`angular.json`, `src/index.html`, `src/app/`, `tsconfig.app.json`). Its dev server cannot load the mock API as a plugin, so `dev-api.ts` is a small server of its own (`npm run api`, port 8787), and `proxy.conf.json` sends `/api`, `/health`, `/socket` and `/global` to it. With a server, `npm run api` starts the server instead. Its `pnpm-workspace.yaml` lets pnpm 11 install the Angular CLI: four of its dependencies have install scripts that they do not need.

Each app has:

| File                                                                         | Purpose                                                                                                                                                         |
| ---------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/platform.ts`                                                            | One `createPlatform` call with comments, and the `notes` entity of Sync                                                                                         |
| `src/main.ts`                                                                | Boots the platform and renders a page: the platform status, online state, open tabs, waiting changes, notes on the server, a theme switch and a language switch |
| `src/style.css`                                                              | Styles that use only the design tokens (`--ds-*`)                                                                                                               |
| `public/i18n/{en,fr}/common.json`                                            | Translation catalogs in ICU MessageFormat                                                                                                                       |
| `dev-api.ts`                                                                 | The API of the dev server: a small mock of `/api/notes`, or a proxy to the server in `server/` (`/api`, `/health`, `/socket`, `/global`)                        |
| `tests/offline.test.ts`                                                      | The generated test: go offline, save a note, go online, and the note reaches the server once                                                                    |
| `vite.config.ts`, `tsconfig.json`, `package.json`, `README.md`, `.gitignore` | The tooling: `dev`, `build`, `preview`, `test`, `typecheck`                                                                                                     |

## Options

| Option           | Default         | Purpose                                                                                                                                                                                               |
| ---------------- | --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `<folder>`       | (required)      | The folder of the app. It must not exist, or be empty.                                                                                                                                                |
| `--template`     | `vue`           | `vue`, `vanilla`, `react`, `svelte` or `angular`.                                                                                                                                                     |
| `--server`       | `none`          | A server in `server/`: `plain` (`@webkrnl/server-core` and the binding of the runtime), `express`, `nest` or `next`.                                                                                  |
| `--platform`     | `node`          | The runtime of the server: `node`, `deno`, `bun` or `workers`. Give it only with `--server`. `plain` runs on each runtime, `express`, `nest` and `next` on `node` only. Another pair is refused.      |
| `--name`         | the folder name | The package name of the app.                                                                                                                                                                          |
| `--local <path>` | none            | Link the packages of a local checkout of this monorepo (`link:`), before the first release. Use `pnpm install` then. An app with a framework also gets TypeScript `paths`, so it sees one copy of it. |

## Servers

With `--server`, the app gets a folder `server/`, a package of its own with its own scripts (`dev`, `test`, `typecheck`). The server meets the client only through the WebKrnl protocol and the API of the app, so any template works with any server.

| Server, runtime    | What it has                                                                                                                           |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| `plain`, `node`    | `createNodeServer` of `@webkrnl/server-node`; the API in `src/api.ts`; `tsx`                                                          |
| `plain`, `deno`    | `Deno.serve` and `createDenoHandler`; `deno.jsonc` (`nodeModulesDir: manual`); `deno test`                                            |
| `plain`, `bun`     | `Bun.serve` and `createBunHandlers`; `bun test`                                                                                       |
| `plain`, `workers` | `createWorkersHandler` and the Durable Object of `createHubObject`; `wrangler.toml`; the test runs the Worker in `workerd` (wrangler) |
| `express`, `node`  | An Express 5 app with `createExpressWebKrnl` and the routes of the API                                                                |
| `nest`, `node`     | A Nest 12 app with `attachToNest`, `webkrnlProvider` and a controller for the API                                                     |
| `next`, `node`     | Next 16 in a custom server of `@webkrnl/server-node` (a route handler cannot accept a socket), with route handlers for the API        |

Each server answers `/socket` and `/global` (WebKrnl), `/api/notes` (the notes of Sync, in memory) and `/health` (`204`, for the reachability probe in production). It listens on port 8787 (`SERVER_PORT`), and the dev server of the client sends these paths to it. Its generated test runs the conformance runner of `@webkrnl/transport` against it. `src/auth.ts` has `demoUserOf`, which accepts any token: replace it with the check of your sign-in before production.

## In this monorepo

```bash
node packages/create/src/cli/cli.ts ../try-webkrnl --template vanilla --local .
cd ../try-webkrnl && pnpm install && pnpm dev
```

`pnpm check:templates` (at the root of the monorepo) does this for each template, and runs the `typecheck`, `test` and `build` scripts of the app. Then it checks each supported server alone (`typecheck` and `test`), and one full pair (`--template vue --server express`) through the proxy of the client. CI runs it. Select templates with `TEMPLATES=react,angular` (`none` for none), servers with `SERVERS=plain-node,express-node`, and skip the pair with `PAIR=0`. The Deno and Bun servers need `deno` and `bun`.

Node 24 runs the TypeScript source. The published package runs the build in `dist/` (ARCHITECTURE §22.5).

## Testing

```bash
pnpm exec vitest run --project node packages/create
BROWSERS=chrome,webkit pnpm exec vitest run --project e2e packages/create   # the M10 gate
```

The gate scaffolds each template with `--local`, installs it, runs its tests, builds it, and drives it offline and online in real browsers. Select templates with `TEMPLATES=react,angular`.
