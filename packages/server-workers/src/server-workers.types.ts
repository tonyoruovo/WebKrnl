/**
 * @fileoverview
 * @summary The types of `@webkrnl/server-workers`, with the few types of Cloudflare Workers that it uses.
 * @author MathAid
 */

import type { IServerCoreOptions } from '@webkrnl/server-core';

/**
 * @summary A socket end of a `WebSocketPair`, as the binding uses it.
 * @example
 * Example 1: Accept and send
 * ```ts
 * server.accept();
 * server.send('{"type":"pong"}');
 * ```
 * @example
 * Example 2: Events
 * ```ts
 * server.addEventListener('message', (event) => console.log(event.data));
 * ```
 * @public
 */
export interface IWorkersSocket {
  /**
   * @summary Starts the socket in this isolate.
   */
  accept(): void;
  /**
   * @summary Sends one text frame.
   * @param {string} data The frame.
   */
  send(data: string): void;
  /**
   * @summary Closes the socket.
   * @param {number} [code] The close code.
   * @param {string} [reason] The reason.
   */
  close(code?: number, reason?: string): void;
  /**
   * @summary Listens to `message`, `close` or `error`.
   * @param {'message' | 'close' | 'error'} type The event.
   * @param {(event: object) => void} listener The listener. A `message` event has `data`.
   */
  addEventListener(
    type: 'message' | 'close' | 'error',
    listener: (event: { readonly data?: unknown }) => void,
  ): void;
}

/**
 * @summary The parts of the runtime of Workers that the binding uses.
 * @description The default reads `WebSocketPair` and makes the `101` response
 * of Workers. A test gives a stand-in, because Node has neither.
 * @example
 * Example 1: The default
 * ```ts
 * createHubObject(options); // uses the runtime of Workers
 * ```
 * @example
 * Example 2: A stand-in for a test
 * ```ts
 * createHubObject({ ...options, runtime: { pair: fakePair, upgrade: (client) => fakeResponse(client) } });
 * ```
 * @public
 */
export interface IWorkersRuntime {
  /**
   * @summary Makes a `WebSocketPair`: the end for the client, and the end for the server.
   * @returns {[IWorkersSocket, IWorkersSocket]} `[client, server]`.
   */
  pair(): [IWorkersSocket, IWorkersSocket];
  /**
   * @summary Makes the `101` response that gives the client end to the runtime.
   * @param {IWorkersSocket} client The client end.
   * @returns {Response} The response.
   */
  upgrade(client: IWorkersSocket): Response;
}

/**
 * @summary A Durable Object namespace, as the Worker uses it.
 * @example
 * Example 1: In the environment
 * ```ts
 * const namespace = env.WEBKRNL_HUB as IDurableObjectNamespace;
 * ```
 * @example
 * Example 2: One object by name
 * ```ts
 * namespace.get(namespace.idFromName('global')).fetch(request);
 * ```
 * @public
 */
export interface IDurableObjectNamespace {
  /**
   * @summary The id of the object with a name.
   * @param {string} name The name.
   * @returns {unknown} The id.
   */
  idFromName(name: string): unknown;
  /**
   * @summary The stub of an object.
   * @param {unknown} id The id.
   * @returns {IDurableObjectStub} The stub.
   */
  get(id: unknown): IDurableObjectStub;
}

/**
 * @summary The stub of a Durable Object, as the Worker uses it.
 * @example
 * Example 1: Send a request to the object
 * ```ts
 * const response = await stub.fetch(request);
 * ```
 * @example
 * Example 2: From the namespace
 * ```ts
 * const stub = namespace.get(namespace.idFromName('global'));
 * ```
 * @public
 */
export interface IDurableObjectStub {
  /**
   * @summary Sends a request to the object.
   * @example
   * The socket of a client
   * ```ts
   * return stub.fetch(request);
   * ```
   * @param {Request} request The request.
   * @returns {Promise<Response>} The answer of the object.
   */
  fetch(request: Request): Promise<Response>;
}

/**
 * @summary Options for {@linkcode createHubObject}: the options of the core, and the runtime.
 * @description Give the same `socketPath` and `httpPath` to {@linkcode createWorkersHandler}.
 * @example
 * Example 1: A token
 * ```ts
 * createHubObject((env) => ({ authenticate: ({ token }) => verify(token, env.SECRET) }));
 * ```
 * @example
 * Example 2: Options without the environment
 * ```ts
 * createHubObject({ authenticate });
 * ```
 * @public
 */
export interface IHubObjectOptions extends IServerCoreOptions {
  /**
   * @summary The runtime of Workers. The default reads `WebSocketPair`. Tests give a stand-in.
   */
  readonly runtime?: IWorkersRuntime;
}

/**
 * @summary Options for {@linkcode createWorkersHandler}.
 * @example
 * Example 1: One object for every connection
 * ```ts
 * createWorkersHandler({ binding: 'WEBKRNL_HUB' });
 * ```
 * @example
 * Example 2: One object for each tenant
 * ```ts
 * createWorkersHandler({ binding: 'WEBKRNL_HUB', shard: (request) => new URL(request.url).hostname });
 * ```
 * @public
 */
export interface IWorkersHandlerOptions {
  /**
   * @summary The name of the Durable Object binding in `wrangler` (the key in `env`).
   */
  readonly binding: string;
  /**
   * @summary The name of the object for a request. The default is `'global'`: one object for every connection.
   * @description Every connection of one audience must reach the same object, so the shard must come from a value that the request always carries (for example a tenant in the host).
   */
  readonly shard?: (request: Request) => string;
  /**
   * @summary The path of the socket. The default is `/socket`. Use the value of the core.
   */
  readonly socketPath?: string;
  /**
   * @summary The base path of the HTTP fallback. The default is `/global`. Use the value of the core.
   */
  readonly httpPath?: string;
  /**
   * @summary Answers a request whose path is not of WebKrnl. The default answers `404`.
   */
  readonly fallback?: (
    request: Request,
    env: Record<string, unknown>,
  ) => Response | Promise<Response>;
}

/**
 * @summary The class of the Durable Object that runs a core.
 * @example
 * Example 1: Export it from the Worker
 * ```ts
 * export const WebKrnlHub = createHubObject({ authenticate });
 * ```
 * @example
 * Example 2: In wrangler.toml
 * ```ts
 * // [[durable_objects.bindings]] name = "WEBKRNL_HUB" class_name = "WebKrnlHub"
 * ```
 * @public
 */
export type THubObjectClass = new (
  state: unknown,
  env: Record<string, unknown>,
) => { fetch(request: Request): Promise<Response> };
