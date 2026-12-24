/**
 * @fileoverview
 * @summary The Express wrapper of `@webkrnl/server-core`: middleware for the HTTP fallback, and the socket on the server of `app.listen`.
 * @description
 * Implements docs/ARCHITECTURE.md §25.3. It uses the Node binding
 * (`@webkrnl/server-node`), and it does not depend on Express: the middleware
 * has the shape that Express calls.
 *
 * ```text
 *   app.use(webkrnl.middleware)      <httpPath>/* --> core.handleHttp;  other paths --> next()
 *   webkrnl.attach(app.listen(port)) 'upgrade' on <socketPath> --> core.connect
 *   ```
 *
 * @example
 * An Express app
 * ```ts
 * import express from 'express';
 * import { createServerCore } from '@webkrnl/server-core';
 * import { createExpressWebKrnl } from '@webkrnl/express';
 *
 * const app = express();
 * const webkrnl = createExpressWebKrnl(createServerCore({ authenticate }));
 * app.use(webkrnl.middleware);
 * webkrnl.attach(app.listen(8080));
 * ```
 *
 * @author MathAid
 */

import type { IServerCore } from '@webkrnl/server-core';
import { attachWebKrnl, createNodeHttpHandler, type IAttachOptions } from '@webkrnl/server-node';

import type { IExpressWebKrnl } from './express.types';

/**
 * @summary Creates the middleware and the socket attach of WebKrnl for an Express app.
 *
 * @description
 * The middleware answers the HTTP fallback of the core, and calls `next()`
 * for another path, so the routes of the app keep working. A body that
 * `express.json()` parsed already is used. `attach` accepts the sockets on
 * the server that `app.listen` returns.
 *
 * @example
 * Example 1: An app
 * ```ts
 * const webkrnl = createExpressWebKrnl(core);
 * app.use(webkrnl.middleware);
 * webkrnl.attach(app.listen(8080));
 * ```
 *
 * @example
 * Example 2: Report the errors of the sockets
 * ```ts
 * createExpressWebKrnl(core, { onError: (error) => logger.warn(error) });
 * ```
 *
 * @param {IServerCore} core The handler of the protocol.
 * @param {IAttachOptions} [options] The reporter of socket errors.
 * @returns {IExpressWebKrnl} The middleware and `attach`.
 *
 * @public
 */
export function createExpressWebKrnl(
  core: IServerCore,
  options: IAttachOptions = {},
): IExpressWebKrnl {
  const handle = createNodeHttpHandler(core);
  return {
    middleware(req, res, next) {
      handle(req, res).then(
        (done) => {
          if (!done) next();
        },
        (error: unknown) => next(error),
      );
    },
    attach: (server) => attachWebKrnl(server, core, options),
  };
}
