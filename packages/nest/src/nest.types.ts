/// <reference types="node" />
/**
 * @fileoverview
 * @summary The types of `@webkrnl/nest`: the few shapes of Nest that the wrapper uses.
 * @author MathAid
 */

import type { Server } from 'node:http';
import type { Server as HttpsServer } from 'node:https';

import type { IServerCore } from '@webkrnl/server-core';

import type { WEBKRNL_CORE } from './nest.const';

/**
 * @summary The part of a Nest application (`INestApplication`) that the wrapper uses.
 * @example
 * Example 1: From NestFactory
 * ```ts
 * const app = await NestFactory.create(AppModule); // fits INestAppLike
 * ```
 * @example
 * Example 2: The HTTP server
 * ```ts
 * app.getHttpServer().on('upgrade', onUpgrade);
 * ```
 * @public
 */
export interface INestAppLike {
  /**
   * @summary Adds a global middleware (the adapter of Express or of Fastify runs it).
   * @param {Function} middleware The middleware: `(req, res, next) => void`.
   * @returns {unknown} The application.
   */
  use(middleware: (req: never, res: never, next: (error?: unknown) => void) => void): unknown;
  /**
   * @summary The server of Node under the application.
   * @returns {Server | HttpsServer} The server.
   */
  getHttpServer(): Server | HttpsServer;
}

/**
 * @summary A value provider of Nest for the core.
 * @example
 * Example 1: In a module
 * ```ts
 * // @Module({ providers: [webkrnlProvider(core)], exports: [WEBKRNL_CORE] })
 * ```
 * @example
 * Example 2: The shape
 * ```ts
 * // { provide: 'WEBKRNL_CORE', useValue: core }
 * ```
 * @public
 */
export interface IWebKrnlProvider {
  /**
   * @summary The token: {@linkcode WEBKRNL_CORE}.
   */
  readonly provide: typeof WEBKRNL_CORE;
  /**
   * @summary The core.
   */
  readonly useValue: IServerCore;
}
