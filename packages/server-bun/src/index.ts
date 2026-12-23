/**
 * @fileoverview
 * @module @webkrnl/server-bun
 * @summary The public API of `@webkrnl/server-bun`.
 * @description
 * The Bun binding of `@webkrnl/server-core` (docs/ARCHITECTURE.md §25.2):
 * the `fetch` and `websocket` handlers of `Bun.serve`.
 *
 * ```text
 *   @webkrnl/server-bun
 *   +-- createBunHandlers   { fetch, websocket }, for Bun.serve
 *   ```
 *
 * @example
 * A server
 * ```ts
 * Bun.serve({ port: 8080, ...createBunHandlers(createServerCore({ authenticate })) });
 * ```
 *
 * @see [Package README](../README.md)
 * @author MathAid
 */

export { createBunHandlers } from './server-bun';
export type {
  IBunHandlerOptions,
  IBunHandlers,
  IBunServer,
  IBunSocketData,
  IBunWebSocket,
} from './server-bun.types';
