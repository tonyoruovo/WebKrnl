/**
 * @fileoverview
 * @summary The types of `@webkrnl/create`.
 * @author MathAid
 */

import type { SERVER_PLATFORMS, SERVERS, TEMPLATES } from './create.const.ts';

/**
 * @summary The templates: a Vue, plain TypeScript, React, Svelte or Angular app.
 * @public
 */
export type TTemplate = (typeof TEMPLATES)[number];

/**
 * @summary The servers of `--server`: `none`, `plain`, `express`, `nest` or `next`.
 * @public
 */
export type TServer = (typeof SERVERS)[number];

/**
 * @summary The runtimes of `--platform`: `node`, `deno`, `bun` or `workers`.
 * @public
 */
export type TServerPlatform = (typeof SERVER_PLATFORMS)[number];

/**
 * @summary Options of {@linkcode scaffold}.
 *
 * @example
 * Example 1: A Vue app
 * ```ts
 * const options: IScaffoldOptions = { directory: 'shop', template: 'vue' };
 * ```
 *
 * @example
 * Example 2: A React app with an Express server
 * ```ts
 * const options: IScaffoldOptions = { directory: 'shop', template: 'react', server: 'express' };
 * ```
 *
 * @example
 * Example 3: Against a local checkout of WebKrnl
 * ```ts
 * const options: IScaffoldOptions = { directory: 'try', template: 'vanilla', local: '../webkrnl' };
 * ```
 *
 * @public
 */
export interface IScaffoldOptions {
  /**
   * @summary The folder of the new app. It must not exist, or be empty.
   */
  readonly directory: string;
  /**
   * @summary The template. The default is `vue`.
   */
  readonly template?: TTemplate;
  /**
   * @summary The server in `server/`. The default is `none`.
   */
  readonly server?: TServer;
  /**
   * @summary The runtime of the server. The default is `node`.
   * @description Give it only with a server. `plain` runs on each runtime,
   * `express`, `nest` and `next` on `node` only ({@linkcode SERVER_SUPPORT}).
   */
  readonly platform?: TServerPlatform;
  /**
   * @summary The package name of the app. The default is the name of the folder.
   */
  readonly name?: string;
  /**
   * @summary The URL that the reachability probe of the app requests.
   * @description The default is {@linkcode DEFAULT_PROBE_URL}. Use the health
   * endpoint of the server of the app. It must be an absolute `http:` or
   * `https:` URL, without a user name or password, on a host that is not
   * local (`localhost`, `*.localhost`, `127.0.0.0/8`, `[::1]`, `0.0.0.0`).
   */
  readonly probeUrl?: string;
  /**
   * @summary A local checkout of the WebKrnl monorepo: the app links its packages (`link:`) instead of the registry.
   */
  readonly local?: string;
  /**
   * @summary The version of the `@webkrnl/*` packages. The default is the version of the scaffolder.
   */
  readonly version?: string;
}

/**
 * @summary What {@linkcode scaffold} wrote.
 * @public
 */
export interface IScaffoldResult {
  /**
   * @summary The absolute folder of the app.
   */
  readonly directory: string;
  /**
   * @summary The package name of the app.
   */
  readonly name: string;
  /**
   * @summary The template.
   */
  readonly template: TTemplate;
  /**
   * @summary The server, or `none`.
   */
  readonly server: TServer;
  /**
   * @summary The runtime of the server. It is `node` when the app has no server.
   */
  readonly platform: TServerPlatform;
  /**
   * @summary The files written, relative to the folder, sorted.
   */
  readonly files: readonly string[];
}
