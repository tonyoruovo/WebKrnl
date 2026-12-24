/// <reference types="node" />
/**
 * @fileoverview
 * @summary The types of `@webkrnl/express`.
 * @author MathAid
 */

import type { IncomingMessage, Server, ServerResponse } from 'node:http';
import type { Server as HttpsServer } from 'node:https';

/**
 * @summary A middleware of Express (or of Connect), as the wrapper makes it.
 * @description Express gives `req` and `res` that extend the types of Node,
 * so a function of this type is a middleware of Express.
 * @example
 * Example 1: In an app
 * ```ts
 * app.use(webkrnl.middleware);
 * ```
 * @example
 * Example 2: On a router
 * ```ts
 * router.use(webkrnl.middleware);
 * ```
 * @public
 */
export type TExpressMiddleware = (
  req: IncomingMessage,
  res: ServerResponse,
  next: (error?: unknown) => void,
) => void;

/**
 * @summary The parts of WebKrnl for an Express app.
 * @example
 * Example 1: An app
 * ```ts
 * const webkrnl = createExpressWebKrnl(core);
 * app.use(webkrnl.middleware);
 * webkrnl.attach(app.listen(8080));
 * ```
 * @example
 * Example 2: Stopping
 * ```ts
 * const detach = webkrnl.attach(server);
 * detach();
 * ```
 * @public
 */
export interface IExpressWebKrnl {
  /**
   * @summary The middleware of the HTTP fallback.
   * @description It answers `<httpPath>/publish` and `<httpPath>/poll`, and calls `next()` for another path. An error goes to `next(error)`.
   */
  readonly middleware: TExpressMiddleware;
  /**
   * @summary Accepts the sockets of WebKrnl on the server of `app.listen`.
   * @example
   * After listen
   * ```ts
   * webkrnl.attach(app.listen(8080));
   * ```
   * @param {Server | HttpsServer} server The server that `app.listen` returned.
   * @returns {() => void} Stops accepting sockets, and closes the open ones.
   */
  attach(server: Server | HttpsServer): () => void;
}
