/**
 * @fileoverview
 * @summary The Cloudflare Workers binding of `@webkrnl/server-core`: a Worker that routes to a Durable Object, which runs the core.
 * @description
 * Implements docs/ARCHITECTURE.md §25.2. An isolate of Workers does not
 * share memory with another isolate, so the sockets of one audience must meet
 * in one place: a Durable Object. The Worker sends the socket and the HTTP
 * fallback to the object, and the object runs one core.
 *
 * ```text
 *   Worker fetch:  core paths --> env[binding].get(idFromName(shard(request))).fetch(request)
 *                  other     --> fallback(request, env), or 404
 *   Durable Object fetch:  socketPath --> WebSocketPair, accept --> core.connect --> 101
 *                          httpPath/* --> core.handleHttp
 *   ```
 *
 * The object keeps its sockets in memory, so it does not use the hibernation
 * API: a hibernated object would lose the subscriptions.
 *
 * @example
 * The Worker
 * ```ts
 * export const WebKrnlHub = createHubObject((env) => ({ authenticate: ({ token }) => verify(token, env) }));
 * export default createWorkersHandler({ binding: 'WEBKRNL_HUB' });
 * ```
 *
 * @author MathAid
 */

import { SERVER_CORE_DEFAULTS, createServerCore, type IServerCore } from '@webkrnl/server-core';

import { WorkersBindingError } from './server-workers.error';
import { workersRuntime } from './server-workers.io';
import type {
  IDurableObjectNamespace,
  IHubObjectOptions,
  IWorkersHandlerOptions,
  THubObjectClass,
} from './server-workers.types';

/**
 * @summary Creates the class of the Durable Object that runs a core.
 *
 * @description
 * Export the class from the Worker, and declare it in the `wrangler`
 * configuration. Each object makes its core from the options, once. A
 * function of the environment can read secrets. A request on the socket path
 * without `upgrade: websocket` gets `426`.
 *
 * @example
 * Example 1: With a secret of the environment
 * ```ts
 * export const WebKrnlHub = createHubObject((env) => ({
 *   authenticate: ({ token }) => verify(token, env.JWT_SECRET as string),
 * }));
 * ```
 *
 * @example
 * Example 2: Without the environment
 * ```ts
 * export const WebKrnlHub = createHubObject({ authenticate });
 * ```
 *
 * @param {IHubObjectOptions | ((env: Record<string, unknown>) => IHubObjectOptions)} options The options of the core, or a function of the environment that returns them.
 * @returns {THubObjectClass} The class of the Durable Object.
 *
 * @public
 */
export function createHubObject(
  options: IHubObjectOptions | ((env: Record<string, unknown>) => IHubObjectOptions),
): THubObjectClass {
  return class WebKrnlHub {
    readonly #core: IServerCore;
    readonly #options: IHubObjectOptions;

    /**
     * @summary Creates the object and its core.
     * @param {unknown} _state The state of the Durable Object (not used).
     * @param {Record<string, unknown>} env The environment of the Worker.
     */
    constructor(_state: unknown, env: Record<string, unknown>) {
      this.#options = typeof options === 'function' ? options(env) : options;
      this.#core = createServerCore(this.#options);
    }

    /**
     * @summary Answers a request that the Worker sent to the object.
     * @param {Request} request The request.
     * @returns {Promise<Response>} A `101` for a socket, the answer of the core, or `404`.
     */
    async fetch(request: Request): Promise<Response> {
      const core = this.#core;
      if (new URL(request.url).pathname === core.socketPath) {
        if (request.headers.get('upgrade')?.toLowerCase() !== 'websocket') {
          return new Response('Expected a WebSocket upgrade.', { status: 426 });
        }
        const runtime = this.#options.runtime ?? workersRuntime();
        const [client, server] = runtime.pair();
        server.accept();
        const connection = core.connect(
          {
            send: (text) => server.send(text),
            close: (code, reason) => server.close(code, reason),
          },
          request,
        );
        server.addEventListener('message', (event) => {
          if (typeof event.data === 'string') connection.receive(event.data);
        });
        server.addEventListener('close', () => connection.closed());
        server.addEventListener('error', () => connection.closed());
        return runtime.upgrade(client);
      }
      return (await core.handleHttp(request)) ?? new Response('Not found', { status: 404 });
    }
  };
}

/**
 * @summary Creates the `fetch` of the Worker: it sends the paths of WebKrnl to the Durable Object.
 *
 * @description
 * A request on the socket path or under the HTTP path goes to the object with
 * the name `shard(request)` (default `'global'`) in the namespace
 * `env[binding]`. Another request goes to `fallback`, or gets `404`. Give the
 * same paths as the core of the object.
 *
 * @example
 * Example 1: One object for every connection
 * ```ts
 * export default createWorkersHandler({ binding: 'WEBKRNL_HUB' });
 * ```
 *
 * @example
 * Example 2: An application beside it
 * ```ts
 * export default createWorkersHandler({ binding: 'WEBKRNL_HUB', fallback: (request, env) => app.fetch(request, env) });
 * ```
 *
 * @param {IWorkersHandlerOptions} options The binding, the shard, the paths and the fallback.
 * @returns {{ fetch(request: Request, env: Record<string, unknown>): Promise<Response> }} The handler of the Worker.
 * @throws {WorkersBindingError} From `fetch`, when `env` has no binding with the name.
 *
 * @public
 */
export function createWorkersHandler(options: IWorkersHandlerOptions): {
  fetch(request: Request, env: Record<string, unknown>): Promise<Response>;
} {
  const socketPath = options.socketPath ?? SERVER_CORE_DEFAULTS.socketPath;
  const httpPath = options.httpPath ?? SERVER_CORE_DEFAULTS.httpPath;
  return {
    async fetch(request, env) {
      const path = new URL(request.url).pathname;
      if (path === socketPath || path.startsWith(`${httpPath}/`)) {
        const namespace = env[options.binding] as IDurableObjectNamespace | undefined;
        if (!namespace || typeof namespace.idFromName !== 'function') {
          throw new WorkersBindingError(options.binding);
        }
        const name = options.shard?.(request) ?? 'global';
        return namespace.get(namespace.idFromName(name)).fetch(request);
      }
      return options.fallback
        ? await options.fallback(request, env)
        : new Response('Not found', { status: 404 });
    },
  };
}
