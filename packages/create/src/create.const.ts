/**
 * @fileoverview
 * @summary The constants of `@webkrnl/create`.
 * @author MathAid
 */

import type { TServer, TServerPlatform, TTemplate } from './create.types.ts';

/**
 * @summary The templates that exist.
 * @description The values of {@linkcode TTemplate}, in a fixed order. The tuple is
 * public, so it is frozen. Use {@linkcode isTemplate} to test a value.
 * @constant
 * @public
 */
export const TEMPLATES = Object.freeze(['vue', 'vanilla', 'react', 'svelte', 'angular'] as const);

/**
 * @summary The servers that the scaffolder can write in `server/` (`--server`).
 * @description `none` (the default) writes no server. `plain` is a binding of
 * `@webkrnl/server-core` alone, and `express`, `nest` and `next` are the
 * framework wrappers (ARCHITECTURE §26.2). The tuple is public, so it is
 * frozen. Use {@linkcode isServer} to test a value.
 * @constant
 * @public
 */
export const SERVERS = Object.freeze(['none', 'plain', 'express', 'nest', 'next'] as const);

/**
 * @summary The runtimes of a server (`--platform`).
 * @description The values of {@linkcode TServerPlatform}. The default is
 * `node`. Use {@linkcode isServerPlatform} to test a value.
 * @constant
 * @public
 */
export const SERVER_PLATFORMS = Object.freeze(['node', 'deno', 'bun', 'workers'] as const);

/**
 * @summary The runtimes on which each server runs: the supported pairs of `--server` and `--platform`.
 * @description `plain` runs on each runtime. The framework wrappers run on
 * Node only. The scaffolder refuses another pair. Use
 * {@linkcode isSupportedServer} to test a pair.
 * @constant
 * @public
 */
export const SERVER_SUPPORT: Readonly<
  Record<Exclude<TServer, 'none'>, readonly TServerPlatform[]>
> = Object.freeze({
  plain: Object.freeze(['node', 'deno', 'bun', 'workers'] as const),
  express: Object.freeze(['node'] as const),
  nest: Object.freeze(['node'] as const),
  next: Object.freeze(['node'] as const),
});

/**
 * @summary The port of the server of a new app in development: 8787.
 * @description The dev server of the client sends `/api`, `/health` and the
 * paths of WebKrnl to `http://localhost:8787`. It is also the port of
 * `wrangler dev`.
 * @constant {8787}
 * @public
 */
export const SERVER_PORT = 8787;

/**
 * @summary The server templates that answer with `fetch` handlers, and so share `templates/servers/fetch`.
 * @constant
 * @internal
 */
export const FETCH_SERVERS: readonly string[] = Object.freeze([
  'plain-deno',
  'plain-bun',
  'plain-workers',
]);

/**
 * @summary The files of a client template that a scaffold with a server leaves out.
 * @description The mock API of the `angular` template is a server of its own
 * on {@linkcode SERVER_PORT}. With a server, the server answers there.
 * @constant
 * @internal
 */
export const MOCK_SERVER_FILES: Readonly<Record<TTemplate, readonly string[]>> = Object.freeze({
  vue: [],
  vanilla: [],
  react: [],
  svelte: [],
  angular: ['dev-api.ts'],
});

/**
 * @summary The default URL of the reachability probe of a new app: `https://www.gstatic.com/generate_204`.
 * @description
 * A public connectivity check that answers `204` with an empty body. The
 * probe of the app requests it at each interval, so each user of the app
 * sends a request to this third party. Replace it with the health endpoint
 * of the server of the app (`--probe-url`, or `PROBE_URL` in
 * `src/platform.ts`).
 * @constant {'https://www.gstatic.com/generate_204'}
 * @public
 */
export const DEFAULT_PROBE_URL = 'https://www.gstatic.com/generate_204';

/**
 * @summary The help of the command.
 * @public
 */
export const HELP: string = `Create a WebKrnl app.

Usage: npm init @webkrnl <folder> [--template vue|vanilla|react|svelte|angular]
         [--server none|plain|express|nest|next] [--platform node|deno|bun|workers]
         [--name <name>] [--probe-url <url>] [--local <path>]

  --template   vue (Vue 3, vue-router, @webkrnl/vue), vanilla (TypeScript only), react (React 19,
               React Router, @webkrnl/react), svelte (Svelte 5, @webkrnl/svelte) or angular
               (Angular 22 with the Angular CLI, @webkrnl/angular). Default: vue.
  --server     a server in server/: plain (@webkrnl/server-core alone), express, nest or next.
               Default: none.
  --platform   the runtime of the server: node, deno, bun or workers. plain runs on each one,
               express, nest and next on node only. Default: node.
  --name       the package name of the app. Default: the name of the folder.
  --probe-url  the URL that the reachability probe requests: use the health endpoint of your server.
               It must not be localhost. Without it, the command asks in a terminal (Enter keeps
               the default) and uses ${DEFAULT_PROBE_URL} elsewhere.
  --local      a local checkout of the WebKrnl monorepo: link its packages instead of the registry.
  --help       this text.`;

/**
 * @summary The TypeScript `paths` of an app that links a local checkout, for each template.
 * @description
 * With `--local`, a package of the checkout resolves its framework (for
 * example `vue` or `react`) from the checkout, so TypeScript sees two copies,
 * and a type of one copy is not a type of the other. Vite removes the second
 * copy at run time (`resolve.dedupe`). These paths do the same for
 * TypeScript. The scaffolder writes them in place of the `{{localPaths}}`
 * placeholder of a `tsconfig.json`. A template without a framework has no
 * paths.
 * @constant
 * @internal
 */
export const LOCAL_PATHS: Readonly<Record<TTemplate, readonly string[]>> = Object.freeze({
  vue: ['vue', 'vue-router'],
  vanilla: [],
  react: ['react', 'react/*', 'react-dom', 'react-dom/*', 'react-router'],
  svelte: ['svelte', 'svelte/*'],
  angular: ['@angular/core', '@angular/core/*', 'rxjs', 'rxjs/*'],
});

/**
 * @summary The folder in `node_modules` that has the types of a package, for {@linkcode LOCAL_PATHS}.
 * @description React has its types in `@types/react` and `@types/react-dom`. The other packages have their own.
 * @constant
 * @internal
 */
export const TYPES_PACKAGES: Readonly<Record<string, string>> = Object.freeze({
  react: '@types/react',
  'react-dom': '@types/react-dom',
});
