/**
 * @fileoverview
 * @module @webkrnl/express
 * @summary The public API of `@webkrnl/express`.
 * @description
 * The Express wrapper of `@webkrnl/server-core` (docs/ARCHITECTURE.md
 * §25.3): middleware for the HTTP fallback, and the socket on the server of
 * `app.listen`.
 *
 * ```text
 *   @webkrnl/express
 *   +-- createExpressWebKrnl   { middleware, attach(server) }
 *   ```
 *
 * @example
 * An Express app
 * ```ts
 * const webkrnl = createExpressWebKrnl(createServerCore({ authenticate }));
 * app.use(webkrnl.middleware);
 * webkrnl.attach(app.listen(8080));
 * ```
 *
 * @see [Package README](../README.md)
 * @author MathAid
 */

export { createExpressWebKrnl } from './express';
export type { IExpressWebKrnl, TExpressMiddleware } from './express.types';
