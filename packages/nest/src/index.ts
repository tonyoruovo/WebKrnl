/**
 * @fileoverview
 * @module @webkrnl/nest
 * @summary The public API of `@webkrnl/nest`.
 * @description
 * The Nest wrapper of `@webkrnl/server-core` (docs/ARCHITECTURE.md §25.3):
 * the HTTP fallback and the socket on a Nest application, and a provider of
 * the core. It has no decorator and no dependency on Nest.
 *
 * ```text
 *   @webkrnl/nest
 *   +-- attachToNest      app.use(middleware) and the socket on app.getHttpServer()
 *   +-- webkrnlProvider   { provide: WEBKRNL_CORE, useValue: core }
 *   +-- WEBKRNL_CORE      the token for @Inject
 *   ```
 *
 * @example
 * main.ts
 * ```ts
 * const app = await NestFactory.create(AppModule);
 * attachToNest(app, core);
 * await app.listen(3000);
 * ```
 *
 * @see [Package README](../README.md)
 * @author MathAid
 */

export { WEBKRNL_CORE } from './nest.const';
export { attachToNest, webkrnlProvider } from './nest';
export type { INestAppLike, IWebKrnlProvider } from './nest.types';
