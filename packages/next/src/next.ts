/**
 * @fileoverview
 * @summary The Next wrapper of `@webkrnl/server-core`: the route handlers of the HTTP fallback (App Router).
 * @description
 * Implements docs/ARCHITECTURE.md §25.3. A route handler of Next gets a web
 * `Request` and returns a `Response`, so the handlers call
 * `core.handleHttp`. A route handler cannot accept a WebSocket: for the
 * socket, run Next in a custom server with `@webkrnl/server-node`, or use the
 * HTTP fallback alone. The package does not depend on Next.
 *
 * ```text
 *   app/global/[...webkrnl]/route.ts
 *     export const { GET, POST } = createNextHandlers(core)
 *       GET  <httpPath>/poll     --> core.handleHttp
 *       POST <httpPath>/publish  --> core.handleHttp
 *       another path             --> 404
 *   ```
 *
 * @example
 * route.ts
 * ```ts
 * import { createNextHandlers } from '@webkrnl/next';
 * import { core } from '@/server/webkrnl';
 *
 * export const dynamic = 'force-dynamic';
 * export const { GET, POST } = createNextHandlers(core);
 * ```
 *
 * @author MathAid
 */

import type { IServerCore } from '@webkrnl/server-core';

import type { INextHandlers } from './next.types';

/**
 * @summary Creates the route handlers of the HTTP fallback for the App Router of Next.
 *
 * @description
 * Put them in `app/<httpPath>/[...webkrnl]/route.ts`, for example
 * `app/global/[...webkrnl]/route.ts`. Make the route dynamic
 * (`export const dynamic = 'force-dynamic'`): a poll must not be cached. In
 * development, Next loads the module again on each change: keep one core in a
 * module variable of `globalThis`. On a serverless host, give the core a bus.
 *
 * @example
 * Example 1: route.ts
 * ```ts
 * export const { GET, POST } = createNextHandlers(core);
 * ```
 *
 * @example
 * Example 2: One core in development
 * ```ts
 * const core = ((globalThis as { webkrnl?: IServerCore }).webkrnl ??= createServerCore({ authenticate }));
 * ```
 *
 * @param {IServerCore} core The handler of the protocol.
 * @returns {INextHandlers} `GET` and `POST`.
 *
 * @public
 */
export function createNextHandlers(core: IServerCore): INextHandlers {
  const answer = async (request: Request) =>
    (await core.handleHttp(request)) ?? new Response('Not found', { status: 404 });
  return { GET: answer, POST: answer };
}
