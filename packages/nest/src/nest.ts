/// <reference types="node" />
/**
 * @fileoverview
 * @summary The Nest wrapper of `@webkrnl/server-core`: the HTTP fallback and the socket on a Nest application, and a provider of the core.
 * @description
 * Implements docs/ARCHITECTURE.md §25.3. Nest needs decorators for its own
 * classes, but this wrapper has no class: it adds a middleware to the
 * application and attaches the socket to the server of Node under it. It
 * does not depend on Nest.
 *
 * ```text
 *   attachToNest(app, core)
 *     app.use(middleware)          <httpPath>/* --> core.handleHttp;  other paths --> next()
 *     app.getHttpServer()          'upgrade' on <socketPath> --> core.connect
 *   webkrnlProvider(core)          { provide: WEBKRNL_CORE, useValue: core }  -->  @Inject(WEBKRNL_CORE)
 *   ```
 *
 * @example
 * main.ts of a Nest application
 * ```ts
 * const app = await NestFactory.create(AppModule);
 * attachToNest(app, core);
 * await app.listen(3000);
 * ```
 *
 * @author MathAid
 */

import type { IncomingMessage, ServerResponse } from 'node:http';

import type { IServerCore } from '@webkrnl/server-core';
import { attachWebKrnl, createNodeHttpHandler, type IAttachOptions } from '@webkrnl/server-node';

import { WEBKRNL_CORE } from './nest.const';
import type { INestAppLike, IWebKrnlProvider } from './nest.types';

/**
 * @summary Adds the HTTP fallback and the socket of WebKrnl to a Nest application.
 *
 * @description
 * Call it after `NestFactory.create` and before `app.listen`. The middleware
 * answers the HTTP fallback of the core and calls `next()` for another path,
 * so the controllers keep working. It works with the adapter of Express and
 * with the adapter of Fastify. The function returns the function that stops
 * accepting sockets.
 *
 * @example
 * Example 1: main.ts
 * ```ts
 * const app = await NestFactory.create(AppModule);
 * attachToNest(app, core);
 * await app.listen(3000);
 * ```
 *
 * @example
 * Example 2: Report the errors of the sockets
 * ```ts
 * attachToNest(app, core, { onError: (error) => logger.warn(error) });
 * ```
 *
 * @param {INestAppLike} app The Nest application.
 * @param {IServerCore} core The handler of the protocol.
 * @param {IAttachOptions} [options] The reporter of socket errors.
 * @returns {() => void} Stops accepting sockets, and closes the open ones.
 *
 * @public
 */
export function attachToNest(
  app: INestAppLike,
  core: IServerCore,
  options: IAttachOptions = {},
): () => void {
  const handle = createNodeHttpHandler(core);
  app.use((req: IncomingMessage, res: ServerResponse, next: (error?: unknown) => void) => {
    handle(req, res).then(
      (done) => {
        if (!done) next();
      },
      (error: unknown) => next(error),
    );
  });
  return attachWebKrnl(app.getHttpServer(), core, options);
}

/**
 * @summary A value provider of Nest that gives the core to the injector.
 *
 * @description
 * Add it to the `providers` of a module, and inject the core with
 * `@Inject(WEBKRNL_CORE)`. The provider is a plain object, so this package
 * has no decorator.
 *
 * @example
 * Example 1: In a module
 * ```ts
 * // @Module({ providers: [webkrnlProvider(core)], exports: [WEBKRNL_CORE] })
 * ```
 *
 * @example
 * Example 2: In a service
 * ```ts
 * // constructor(@Inject(WEBKRNL_CORE) private readonly core: IServerCore) {}
 * ```
 *
 * @param {IServerCore} core The handler of the protocol.
 * @returns {IWebKrnlProvider} `{ provide: WEBKRNL_CORE, useValue: core }`.
 *
 * @public
 */
export function webkrnlProvider(core: IServerCore): IWebKrnlProvider {
  return Object.freeze({ provide: WEBKRNL_CORE, useValue: core });
}
