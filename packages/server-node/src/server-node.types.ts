/**
 * @fileoverview
 * @summary The types of `@webkrnl/server-node`.
 * @author MathAid
 */

import type { IncomingMessage, ServerResponse } from 'node:http';

/**
 * @summary Options for {@linkcode attachWebKrnl}.
 * @example
 * Example 1: Report the errors of the sockets
 * ```ts
 * attachWebKrnl(server, core, { onError: (error) => logger.warn(error) });
 * ```
 * @example
 * Example 2: The defaults
 * ```ts
 * attachWebKrnl(server, core);
 * ```
 * @public
 */
export interface IAttachOptions {
  /**
   * @summary Gets the errors of the sockets (for example a connection that broke).
   */
  readonly onError?: (error: unknown) => void;
}

/**
 * @summary The HTTP handler of the fallback, for an `http` server or a framework.
 * @description It returns `true` when it answered, and `false` when the path
 * is not of WebKrnl, so the caller can answer the request another way.
 * @example
 * Example 1: In a server of Node
 * ```ts
 * createServer(async (req, res) => { if (!(await handle(req, res))) app(req, res); });
 * ```
 * @example
 * Example 2: As middleware
 * ```ts
 * app.use((req, res, next) => void handle(req, res).then((done) => done || next()));
 * ```
 * @public
 */
export type TNodeHttpHandler = (req: IncomingMessage, res: ServerResponse) => Promise<boolean>;

/**
 * @summary Options for {@linkcode createNodeServer}.
 * @example
 * Example 1: An application beside WebKrnl
 * ```ts
 * createNodeServer(core, { fallback: (req, res) => app(req, res) });
 * ```
 * @example
 * Example 2: WebKrnl alone
 * ```ts
 * createNodeServer(core).listen(8080);
 * ```
 * @public
 */
export interface INodeServerOptions extends IAttachOptions {
  /**
   * @summary Answers a request whose path is not of WebKrnl. The default answers `404`.
   */
  readonly fallback?: (req: IncomingMessage, res: ServerResponse) => void;
}
